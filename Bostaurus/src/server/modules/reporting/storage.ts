import "server-only";
import {
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  S3Client,
  type S3ClientConfig,
} from "@aws-sdk/client-s3";
import { constants } from "node:fs";
import { chmod, lstat, mkdir, open, readFile, realpath, unlink } from "node:fs/promises";
import path from "node:path";
import { getAppEnvironment } from "@/server/env";

export interface ReportStorage {
  readonly provider: "LOCAL" | "S3";
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  delete(key: string): Promise<void>;
}

function validKey(key: string) {
  const segments = key.split("/");
  if (
    path.isAbsolute(key) ||
    key.includes("\\") ||
    key.includes("\0") ||
    segments.length < 3 ||
    segments[0] !== "reports" ||
    segments.some(
      (segment) =>
        !segment || segment === "." || segment === ".." || !/^[A-Za-z0-9._-]+$/.test(segment),
    ) ||
    !segments.at(-1)?.endsWith(".pdf")
  )
    throw new Error("Invalid private report storage key");
  return key;
}

function isMissing(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function inside(root: string, candidate: string) {
  const relative = path.relative(root, candidate);
  return (
    relative !== "" &&
    !relative.startsWith(`..${path.sep}`) &&
    relative !== ".." &&
    !path.isAbsolute(relative)
  );
}

export class LocalReportStorage implements ReportStorage {
  readonly provider = "LOCAL" as const;
  readonly root: string;

  constructor(root = process.env.REPORT_LOCAL_STORAGE_DIR || "var/private") {
    this.root = path.resolve(root);
  }

  private resolve(key: string) {
    const target = path.resolve(this.root, validKey(key));
    if (!inside(this.root, target)) throw new Error("Invalid private report path");
    return target;
  }

  private async safeParent(key: string, create: boolean) {
    const target = this.resolve(key);
    if (create) await mkdir(this.root, { recursive: true, mode: 0o700 });
    const rootInfo = await lstat(this.root);
    if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink())
      throw new Error("Invalid private report storage root");
    if (process.platform !== "win32") await chmod(this.root, 0o700);
    const rootReal = await realpath(this.root);
    let current = this.root;
    const parentSegments = path.relative(this.root, path.dirname(target)).split(path.sep);
    for (const segment of parentSegments) {
      current = path.join(current, segment);
      let info;
      try {
        info = await lstat(current);
      } catch (error) {
        if (!create || !isMissing(error)) throw error;
        try {
          await mkdir(current, { mode: 0o700 });
        } catch (mkdirError) {
          if (!(
            mkdirError instanceof Error &&
            "code" in mkdirError &&
            mkdirError.code === "EEXIST"
          ))
            throw mkdirError;
        }
        info = await lstat(current);
      }
      if (!info.isDirectory() || info.isSymbolicLink())
        throw new Error("Invalid private report storage directory");
      if (process.platform !== "win32") await chmod(current, 0o700);
    }
    const parentReal = await realpath(path.dirname(target));
    if (!inside(rootReal, parentReal)) throw new Error("Invalid private report path");
    return { rootReal, target };
  }

  private async safeFile(key: string) {
    const { rootReal, target } = await this.safeParent(key, false);
    const info = await lstat(target);
    if (!info.isFile() || info.isSymbolicLink()) throw new Error("Invalid private report file");
    const targetReal = await realpath(target);
    if (!inside(rootReal, targetReal)) throw new Error("Invalid private report path");
    return target;
  }

  async put(key: string, bytes: Uint8Array) {
    const { target } = await this.safeParent(key, true);
    const noFollow = constants.O_NOFOLLOW ?? 0;
    let handle;
    let created = false;
    try {
      handle = await open(
        target,
        constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | noFollow,
        0o600,
      );
      created = true;
      await handle.writeFile(bytes);
      if (process.platform !== "win32") await handle.chmod(0o600);
    } catch (error) {
      if (created) await unlink(target).catch(() => undefined);
      throw error;
    } finally {
      await handle?.close();
    }
  }

  async get(key: string) {
    let target: string;
    try {
      target = await this.safeFile(key);
    } catch (error) {
      // The five non-commercial development PDFs are private bundled fixtures.
      // Real customer reports never use this path and still require their configured storage.
      if (!isMissing(error) || !/^reports\/demo\/DEMO-RPT-2026-00[1-5]\.pdf$/.test(key))
        throw error;
      return new Uint8Array(
        await readFile(path.join(process.cwd(), "assets", "demo-reports", path.basename(key))),
      );
    }
    const handle = await open(target, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    try {
      const info = await handle.stat();
      if (!info.isFile()) throw new Error("Invalid private report file");
      return new Uint8Array(await handle.readFile());
    } finally {
      await handle.close();
    }
  }

  async delete(key: string) {
    try {
      await unlink(await this.safeFile(key));
    } catch (error) {
      if (!isMissing(error)) throw error;
    }
  }
}

export class S3ReportStorage implements ReportStorage {
  readonly provider = "S3" as const;
  private readonly client: S3Client;

  constructor(
    private readonly bucket: string,
    options: S3ClientConfig,
  ) {
    if (!bucket) throw new Error("REPORT_S3_BUCKET is required");
    this.client = new S3Client(options);
  }

  async put(key: string, bytes: Uint8Array, contentType: string) {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: validKey(key),
        Body: bytes,
        ContentType: contentType,
        ServerSideEncryption: "AES256",
        IfNoneMatch: "*",
      }),
    );
  }

  async get(key: string) {
    const response = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: validKey(key) }),
    );
    if (!response.Body) throw new Error("Private report object is missing");
    return new Uint8Array(await response.Body.transformToByteArray());
  }

  async delete(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: validKey(key) }));
  }
}

export function getReportStorage(
  input: Readonly<Record<string, string | undefined>> = process.env,
) {
  const requested = (input.REPORT_STORAGE_PROVIDER || "local").toLowerCase();
  if (requested === "local") {
    if (getAppEnvironment(input) === "production")
      throw new Error("Production report storage must use the S3 adapter");
    return new LocalReportStorage(input.REPORT_LOCAL_STORAGE_DIR);
  }
  if (requested !== "s3") throw new Error("REPORT_STORAGE_PROVIDER must be local or s3");
  const accessKeyId = input.REPORT_S3_ACCESS_KEY_ID;
  const secretAccessKey = input.REPORT_S3_SECRET_ACCESS_KEY;
  if (Boolean(accessKeyId) !== Boolean(secretAccessKey))
    throw new Error("Both S3 access-key variables must be provided together");
  return new S3ReportStorage(input.REPORT_S3_BUCKET || "", {
    region: input.REPORT_S3_REGION || "us-east-1",
    ...(input.REPORT_S3_ENDPOINT ? { endpoint: input.REPORT_S3_ENDPOINT } : {}),
    forcePathStyle: input.REPORT_S3_FORCE_PATH_STYLE === "true",
    ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
  });
}
