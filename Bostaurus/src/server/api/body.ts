import "server-only";
import { AppError } from "./errors";
export async function readJsonBody(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    throw new AppError("VALIDATION_ERROR");
  const reader = request.body?.getReader();
  if (!reader) throw new AppError("VALIDATION_ERROR");
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16384) {
        await reader.cancel();
        throw new AppError("VALIDATION_ERROR");
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new AppError("VALIDATION_ERROR");
  }
}
