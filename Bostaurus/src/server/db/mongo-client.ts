/* eslint-disable @typescript-eslint/no-explicit-any */
import { randomBytes, randomUUID } from "node:crypto";
import { Decimal128, type ClientSession, type Db, type Document, type Filter } from "mongodb";
import { MODEL_BY_DELEGATE, MODEL_LIST, type ModelMeta } from "./schema-meta";
import {
  Decimal,
  MongoClientKnownRequestError,
  type DbClient,
  type ModelDelegate,
} from "./types";
import { disconnectMongo, getMongoContext } from "./mongo-connection";

function generateId(): string {
  return `cm${Date.now().toString(36)}${randomBytes(8).toString("hex")}`;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date) &&
    !(value instanceof Decimal) &&
    !(value instanceof Decimal128) &&
    !(value instanceof RegExp)
  );
}

function mapMongoError(error: unknown): never {
  if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
    const keyPattern =
      "keyPattern" in error && isPlainObject(error.keyPattern)
        ? Object.keys(error.keyPattern)
        : undefined;
    throw new MongoClientKnownRequestError("Unique constraint failed", {
      code: "P2002",
      meta: keyPattern ? { target: keyPattern } : undefined,
    });
  }
  throw error;
}

function toDecimal128(value: unknown): Decimal128 | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Decimal128) return value;
  if (value instanceof Decimal) return Decimal128.fromString(value.toString());
  if (typeof value === "number" || typeof value === "string") {
    return Decimal128.fromString(new Decimal(value).toString());
  }
  if (typeof value === "object" && value !== null && "toString" in value) {
    return Decimal128.fromString(new Decimal(String(value)).toString());
  }
  return null;
}

function toDecimal(value: unknown): Decimal | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Decimal) return value;
  if (value instanceof Decimal128) return new Decimal(value.toString());
  if (typeof value === "number" || typeof value === "string") return new Decimal(value);
  return new Decimal(String(value));
}

function fieldToMongo(meta: ModelMeta, field: string): string {
  if (meta.primaryKey && field === meta.primaryKey) return "_id";
  return field;
}

function serializeValueForField(meta: ModelMeta, field: string, value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (meta.decimalFields?.includes(field)) {
    return toDecimal128(value);
  }
  if (meta.dateFields?.includes(field)) {
    return value instanceof Date ? value : new Date(String(value));
  }
  return value;
}

function serializeFilterValue(meta: ModelMeta, field: string, value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map((v) => serializeFilterValue(meta, field, v));
  if (meta.decimalFields?.includes(field)) return toDecimal128(value);
  if (meta.dateFields?.includes(field)) return value instanceof Date ? value : new Date(String(value));
  return value;
}

function hydrateDoc(meta: ModelMeta, raw: Document | null): Record<string, any> | null {
  if (!raw) return null;
  const out: Record<string, any> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (key === "_id") {
      if (meta.primaryKey) {
        out[meta.primaryKey] = String(val);
      }
      continue;
    }
    if (meta.decimalFields?.includes(key)) {
      out[key] = toDecimal(val);
    } else if (meta.dateFields?.includes(key)) {
      out[key] = val === null || val === undefined ? null : val instanceof Date ? val : new Date(String(val));
    } else {
      out[key] = val;
    }
  }
  if (meta.defaults) {
    for (const [key, def] of Object.entries(meta.defaults)) {
      if (!(key in out)) {
        out[key] = typeof def === "function" ? def() : def;
      }
    }
  }
  return out;
}

function compositeIdFromRecord(meta: ModelMeta, doc: Record<string, any>): string {
  return (meta.compositePrimaryKey ?? []).map((f) => String(doc[f] ?? "")).join("::");
}

function splitRelationAndScalarData(
  meta: ModelMeta,
  data: Record<string, any>,
): { scalar: Record<string, any>; nested: Array<{ key: string; spec: Record<string, any> }> } {
  const scalar: Record<string, any> = {};
  const nested: Array<{ key: string; spec: Record<string, any> }> = [];
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    if (meta.relations[key] && isPlainObject(value)) {
      nested.push({ key, spec: value });
    } else {
      scalar[key] = value;
    }
  }
  return { scalar, nested };
}

class MongoQueryEngine {
  private readonly acquiredLocks: Array<{ key: string; owner: string }> = [];

  constructor(
    private readonly getContext: () => Promise<{
      client: any;
      db: Db;
      supportsTransactions: boolean;
    }>,
    private readonly session?: ClientSession,
  ) {}

  private opts() {
    return this.session ? { session: this.session } : undefined;
  }

  private async db(): Promise<Db> {
    const ctx = await this.getContext();
    return ctx.db;
  }

  private meta(delegateName: string): ModelMeta {
    const meta = MODEL_BY_DELEGATE.get(delegateName);
    if (!meta) throw new Error(`Unknown model delegate: ${delegateName}`);
    return meta;
  }

  private buildUniqueWhere(meta: ModelMeta, where: Record<string, any>): Record<string, any> {
    if (meta.compositeUniques) {
      for (const [compoundName, fields] of Object.entries(meta.compositeUniques)) {
        if (compoundName in where && isPlainObject(where[compoundName])) {
          const expanded: Record<string, any> = {};
          for (const f of fields) {
            expanded[f] = where[compoundName][f] ?? null;
          }
          const rest = { ...where };
          delete rest[compoundName];
          return { ...rest, ...expanded };
        }
      }
    }
    return where;
  }

  private async resolveFilter(
    delegateName: string,
    where: Record<string, any> | undefined,
  ): Promise<Filter<Document>> {
    if (!where || !Object.keys(where).length) return {};
    const meta = this.meta(delegateName);
    const normalized = this.buildUniqueWhere(meta, where);
    const clauses: Filter<Document>[] = [];

    for (const [key, rawVal] of Object.entries(normalized)) {
      if (rawVal === undefined) continue;

      if (key === "AND") {
        const list = Array.isArray(rawVal) ? rawVal : [rawVal];
        const parts = await Promise.all(list.map((w) => this.resolveFilter(delegateName, w)));
        if (parts.length) clauses.push({ $and: parts });
        continue;
      }
      if (key === "OR") {
        const list = Array.isArray(rawVal) ? rawVal : [rawVal];
        const parts = await Promise.all(list.map((w) => this.resolveFilter(delegateName, w)));
        if (parts.length) clauses.push({ $or: parts });
        continue;
      }
      if (key === "NOT") {
        const list = Array.isArray(rawVal) ? rawVal : [rawVal];
        const parts = await Promise.all(list.map((w) => this.resolveFilter(delegateName, w)));
        if (parts.length === 1) clauses.push({ $nor: [parts[0]] });
        else if (parts.length > 1) clauses.push({ $nor: [{ $and: parts }] });
        continue;
      }

      const rel = meta.relations[key];
      if (rel) {
        const targetMeta = this.meta(rel.targetModel);
        const db = await this.db();
        const targetColl = db.collection(targetMeta.collection);

        if (rel.kind === "belongsTo") {
          const localMongoField = fieldToMongo(meta, rel.foreignKey);
          const targetMongoField = fieldToMongo(targetMeta, rel.targetKey);
          if (rawVal === null || (isPlainObject(rawVal) && rawVal.is === null)) {
            clauses.push({ [localMongoField]: null });
            continue;
          }
          let subWhere: Record<string, any> | undefined;
          if (isPlainObject(rawVal) && "is" in rawVal) {
            if (rawVal.is === null) {
              clauses.push({ [localMongoField]: null });
              continue;
            }
            subWhere = rawVal.is;
          } else if (isPlainObject(rawVal) && "isNot" in rawVal) {
            if (rawVal.isNot === null) {
              clauses.push({ [localMongoField]: { $ne: null } });
              continue;
            }
            const subFilter = await this.resolveFilter(rel.targetModel, rawVal.isNot);
            const matched = await targetColl
              .find(subFilter, { projection: { [targetMongoField]: 1 }, ...this.opts() })
              .toArray();
            const ids = matched.map((d) => d[targetMongoField]);
            clauses.push({ [localMongoField]: { $nin: ids } });
            continue;
          } else if (isPlainObject(rawVal)) {
            subWhere = rawVal;
          }
          const subFilter = await this.resolveFilter(rel.targetModel, subWhere);
          const matched = await targetColl
            .find(subFilter, { projection: { [targetMongoField]: 1 }, ...this.opts() })
            .toArray();
          const ids = matched.map((d) => d[targetMongoField]);
          clauses.push({ [localMongoField]: { $in: ids } });
          continue;
        }

        if (rel.kind === "hasOne") {
          const localMongoField = fieldToMongo(meta, rel.localKey);
          const targetMongoField = fieldToMongo(targetMeta, rel.foreignKey);
          if (rawVal === null || (isPlainObject(rawVal) && rawVal.is === null)) {
            const existing = await targetColl
              .distinct(targetMongoField, {}, this.opts() ?? {});
            clauses.push({ [localMongoField]: { $nin: existing } });
            continue;
          }
          if (isPlainObject(rawVal) && "isNot" in rawVal && rawVal.isNot === null) {
            const existing = await targetColl.distinct(targetMongoField, {}, this.opts() ?? {});
            clauses.push({ [localMongoField]: { $in: existing } });
            continue;
          }
          const subWhere =
            isPlainObject(rawVal) && "is" in rawVal ? rawVal.is : rawVal;
          const subFilter = await this.resolveFilter(rel.targetModel, subWhere);
          const matched = await targetColl
            .find(subFilter, { projection: { [targetMongoField]: 1 }, ...this.opts() })
            .toArray();
          const ids = matched.map((d) => d[targetMongoField]);
          clauses.push({ [localMongoField]: { $in: ids } });
          continue;
        }

        if (rel.kind === "hasMany" && isPlainObject(rawVal)) {
          const localMongoField = fieldToMongo(meta, rel.localKey);
          const targetMongoField = fieldToMongo(targetMeta, rel.foreignKey);

          if ("some" in rawVal) {
            const subFilter = await this.resolveFilter(rel.targetModel, rawVal.some);
            const matched = await targetColl
              .find(subFilter, { projection: { [targetMongoField]: 1 }, ...this.opts() })
              .toArray();
            const ids = matched.map((d) => d[targetMongoField]);
            clauses.push({ [localMongoField]: { $in: ids } });
          }
          if ("none" in rawVal) {
            const subFilter = await this.resolveFilter(rel.targetModel, rawVal.none);
            const matched = await targetColl
              .find(subFilter, { projection: { [targetMongoField]: 1 }, ...this.opts() })
              .toArray();
            const ids = matched.map((d) => d[targetMongoField]);
            clauses.push({ [localMongoField]: { $nin: ids } });
          }
          if ("every" in rawVal) {
            const subFilter = await this.resolveFilter(rel.targetModel, rawVal.every);
            const negatedFilter: Filter<Document> = Object.keys(subFilter).length
              ? { $nor: [subFilter] }
              : { _id: { $in: [] } };
            const failing = Object.keys(subFilter).length
              ? await targetColl
                  .find(negatedFilter, { projection: { [targetMongoField]: 1 }, ...this.opts() })
                  .toArray()
              : [];
            const badIds = failing.map((d) => d[targetMongoField]);
            if (badIds.length) clauses.push({ [localMongoField]: { $nin: badIds } });
          }
          continue;
        }
      }

      const mongoField = fieldToMongo(meta, key);
      if (rawVal === null) {
        clauses.push({ [mongoField]: null });
        continue;
      }
      if (!isPlainObject(rawVal)) {
        clauses.push({ [mongoField]: serializeFilterValue(meta, key, rawVal) });
        continue;
      }

      const fieldOps: Record<string, unknown> = {};
      let hasFieldOps = false;
      const insensitive = rawVal.mode === "insensitive";

      if ("equals" in rawVal) {
        if (rawVal.equals === null) clauses.push({ [mongoField]: null });
        else if (insensitive && typeof rawVal.equals === "string") {
          clauses.push({
            [mongoField]: { $regex: `^${escapeRegex(rawVal.equals)}$`, $options: "i" },
          });
        } else {
          fieldOps.$eq = serializeFilterValue(meta, key, rawVal.equals);
          hasFieldOps = true;
        }
      }
      if ("in" in rawVal) {
        fieldOps.$in = serializeFilterValue(meta, key, rawVal.in);
        hasFieldOps = true;
      }
      if ("notIn" in rawVal) {
        fieldOps.$nin = serializeFilterValue(meta, key, rawVal.notIn);
        hasFieldOps = true;
      }
      if ("lt" in rawVal) {
        fieldOps.$lt = serializeFilterValue(meta, key, rawVal.lt);
        hasFieldOps = true;
      }
      if ("lte" in rawVal) {
        fieldOps.$lte = serializeFilterValue(meta, key, rawVal.lte);
        hasFieldOps = true;
      }
      if ("gt" in rawVal) {
        fieldOps.$gt = serializeFilterValue(meta, key, rawVal.gt);
        hasFieldOps = true;
      }
      if ("gte" in rawVal) {
        fieldOps.$gte = serializeFilterValue(meta, key, rawVal.gte);
        hasFieldOps = true;
      }
      if ("contains" in rawVal && typeof rawVal.contains === "string") {
        fieldOps.$regex = escapeRegex(rawVal.contains);
        if (insensitive) fieldOps.$options = "i";
        hasFieldOps = true;
      }
      if ("startsWith" in rawVal && typeof rawVal.startsWith === "string") {
        fieldOps.$regex = `^${escapeRegex(rawVal.startsWith)}`;
        if (insensitive) fieldOps.$options = "i";
        hasFieldOps = true;
      }
      if ("endsWith" in rawVal && typeof rawVal.endsWith === "string") {
        fieldOps.$regex = `${escapeRegex(rawVal.endsWith)}$`;
        if (insensitive) fieldOps.$options = "i";
        hasFieldOps = true;
      }
      if ("not" in rawVal) {
        if (rawVal.not === null) {
          fieldOps.$ne = null;
          hasFieldOps = true;
        } else if (!isPlainObject(rawVal.not)) {
          fieldOps.$ne = serializeFilterValue(meta, key, rawVal.not);
          hasFieldOps = true;
        } else {
          const inner = await this.resolveFilter(delegateName, { [key]: rawVal.not });
          clauses.push({ $nor: [inner] });
        }
      }

      if (hasFieldOps) {
        clauses.push({ [mongoField]: fieldOps });
      }
    }

    if (!clauses.length) return {};
    if (clauses.length === 1) return clauses[0];
    return { $and: clauses };
  }

  private buildSort(meta: ModelMeta, orderBy: unknown): Record<string, 1 | -1> | undefined {
    if (!orderBy) return undefined;
    const list = Array.isArray(orderBy) ? orderBy : [orderBy];
    const sort: Record<string, 1 | -1> = {};
    for (const item of list) {
      if (!isPlainObject(item)) continue;
      for (const [k, dir] of Object.entries(item)) {
        if (dir === "asc" || dir === "desc") {
          sort[fieldToMongo(meta, k)] = dir === "asc" ? 1 : -1;
        }
      }
    }
    return Object.keys(sort).length ? sort : undefined;
  }

  private async hydrateRelations(
    delegateName: string,
    docs: Record<string, any>[],
    args: { include?: Record<string, any>; select?: Record<string, any> },
  ): Promise<Record<string, any>[]> {
    if (!docs.length) return [];
    const meta = this.meta(delegateName);
    const includeSpec = args.include ?? {};
    const selectSpec = args.select;

    // Collect relation specs from either include or select
    const relationRequests: Array<[string, any]> = [];
    let countSelectSpec: Record<string, any> | undefined;

    if (selectSpec) {
      for (const [k, v] of Object.entries(selectSpec)) {
        if (!v) continue;
        if (k === "_count" && isPlainObject(v) && isPlainObject(v.select)) {
          countSelectSpec = v.select;
        } else if (meta.relations[k]) {
          relationRequests.push([k, v]);
        }
      }
    } else {
      for (const [k, v] of Object.entries(includeSpec)) {
        if (!v) continue;
        if (k === "_count" && isPlainObject(v) && isPlainObject(v.select)) {
          countSelectSpec = v.select;
        } else if (meta.relations[k]) {
          relationRequests.push([k, v]);
        }
      }
    }

    const runRelation = async ([relKey, relRaw]: [string, any]) => {
      const rel = meta.relations[relKey];
      const relArgs = isPlainObject(relRaw) ? relRaw : {};
      const targetMeta = this.meta(rel.targetModel);
      const db = await this.db();
      const targetColl = db.collection(targetMeta.collection);

      if (rel.kind === "belongsTo") {
        const fkValues = [
          ...new Set(
            docs
              .map((d) => d[rel.foreignKey])
              .filter((v) => v !== null && v !== undefined),
          ),
        ];
        if (!fkValues.length) {
          for (const d of docs) d[relKey] = null;
          return;
        }
        const targetMongoKey = fieldToMongo(targetMeta, rel.targetKey);
        const rawTargets = await targetColl
          .find({ [targetMongoKey]: { $in: fkValues } }, this.opts())
          .toArray();
        let hydratedTargets = rawTargets
          .map((t) => hydrateDoc(targetMeta, t)!)
          .filter(Boolean);
        const addedKey = Boolean(relArgs.select && !relArgs.select[rel.targetKey]);
        const childArgs = addedKey
          ? { ...relArgs, select: { ...relArgs.select, [rel.targetKey]: true } }
          : relArgs;
        hydratedTargets = await this.hydrateRelations(rel.targetModel, hydratedTargets, childArgs);
        const map = new Map(hydratedTargets.map((t) => [t[rel.targetKey], t]));
        if (addedKey) {
          for (const t of hydratedTargets) delete t[rel.targetKey];
        }
        for (const d of docs) {
          const fk = d[rel.foreignKey];
          d[relKey] = fk !== null && fk !== undefined ? (map.get(fk) ?? null) : null;
        }
      } else if (rel.kind === "hasOne") {
        const localValues = [
          ...new Set(docs.map((d) => d[rel.localKey]).filter((v) => v !== null && v !== undefined)),
        ];
        if (!localValues.length) {
          for (const d of docs) d[relKey] = null;
          return;
        }
        const targetMongoFk = fieldToMongo(targetMeta, rel.foreignKey);
        const extraFilter = relArgs.where
          ? await this.resolveFilter(rel.targetModel, relArgs.where)
          : {};
        const finalFilter = Object.keys(extraFilter).length
          ? { $and: [{ [targetMongoFk]: { $in: localValues } }, extraFilter] }
          : { [targetMongoFk]: { $in: localValues } };
        const rawTargets = await targetColl.find(finalFilter, this.opts()).toArray();
        let hydratedTargets = rawTargets
          .map((t) => hydrateDoc(targetMeta, t)!)
          .filter(Boolean);
        const addedKey = Boolean(relArgs.select && !relArgs.select[rel.foreignKey]);
        const childArgs = addedKey
          ? { ...relArgs, select: { ...relArgs.select, [rel.foreignKey]: true } }
          : relArgs;
        hydratedTargets = await this.hydrateRelations(rel.targetModel, hydratedTargets, childArgs);
        const map = new Map(hydratedTargets.map((t) => [t[rel.foreignKey], t]));
        if (addedKey) {
          for (const t of hydratedTargets) delete t[rel.foreignKey];
        }
        for (const d of docs) {
          d[relKey] = map.get(d[rel.localKey]) ?? null;
        }
      } else if (rel.kind === "hasMany") {
        const localValues = [
          ...new Set(docs.map((d) => d[rel.localKey]).filter((v) => v !== null && v !== undefined)),
        ];
        if (!localValues.length) {
          for (const d of docs) d[relKey] = [];
          return;
        }
        const targetMongoFk = fieldToMongo(targetMeta, rel.foreignKey);
        const extraFilter = relArgs.where
          ? await this.resolveFilter(rel.targetModel, relArgs.where)
          : {};
        const finalFilter = Object.keys(extraFilter).length
          ? { $and: [{ [targetMongoFk]: { $in: localValues } }, extraFilter] }
          : { [targetMongoFk]: { $in: localValues } };
        let cursor = targetColl.find(finalFilter, this.opts());
        const sort = this.buildSort(targetMeta, relArgs.orderBy);
        if (sort) cursor = cursor.sort(sort);
        const rawTargets = await cursor.toArray();
        let hydratedTargets = rawTargets
          .map((t) => hydrateDoc(targetMeta, t)!)
          .filter(Boolean);
        const addedKey = Boolean(relArgs.select && !relArgs.select[rel.foreignKey]);
        const childArgs = addedKey
          ? { ...relArgs, select: { ...relArgs.select, [rel.foreignKey]: true } }
          : relArgs;
        hydratedTargets = await this.hydrateRelations(rel.targetModel, hydratedTargets, childArgs);
        const grouped = new Map<unknown, Record<string, any>[]>();
        for (const t of hydratedTargets) {
          const k = t[rel.foreignKey];
          const list = grouped.get(k);
          if (list) list.push(t);
          else grouped.set(k, [t]);
        }
        if (addedKey) {
          for (const t of hydratedTargets) delete t[rel.foreignKey];
        }
        for (const d of docs) {
          let list = grouped.get(d[rel.localKey]) ?? [];
          if (typeof relArgs.skip === "number") list = list.slice(relArgs.skip);
          if (typeof relArgs.take === "number") list = list.slice(0, relArgs.take);
          d[relKey] = list;
        }
      }
    };

    const runCountSelect = async ([relKey, countArg]: [string, any]) => {
      const rel = meta.relations[relKey];
      if (!rel || rel.kind !== "hasMany") return;
      const targetMeta = this.meta(rel.targetModel);
      const db = await this.db();
      const targetColl = db.collection(targetMeta.collection);
      const targetMongoFk = fieldToMongo(targetMeta, rel.foreignKey);
      const localValues = docs.map((d) => d[rel.localKey]);
      const extraWhere =
        isPlainObject(countArg) && countArg.where
          ? await this.resolveFilter(rel.targetModel, countArg.where)
          : {};
      const matchStage = Object.keys(extraWhere).length
        ? { $and: [{ [targetMongoFk]: { $in: localValues } }, extraWhere] }
        : { [targetMongoFk]: { $in: localValues } };
      const counts = await targetColl
        .aggregate<{ _id: unknown; n: number }>(
          [{ $match: matchStage }, { $group: { _id: `$${targetMongoFk}`, n: { $sum: 1 } } }],
          this.opts(),
        )
        .toArray();
      const countMap = new Map(counts.map((c) => [c._id, c.n]));
      for (const d of docs) {
        d._count[relKey] = countMap.get(d[rel.localKey]) ?? 0;
      }
    };

    if (countSelectSpec) {
      for (const d of docs) {
        d._count = {};
      }
    }

    if (this.session) {
      for (const entry of relationRequests) await runRelation(entry);
      if (countSelectSpec) {
        for (const entry of Object.entries(countSelectSpec)) await runCountSelect(entry);
      }
    } else {
      const tasks: Promise<void>[] = relationRequests.map(runRelation);
      if (countSelectSpec) {
        for (const entry of Object.entries(countSelectSpec)) tasks.push(runCountSelect(entry));
      }
      await Promise.all(tasks);
    }

    if (selectSpec) {
      return docs.map((d) => {
        const projected: Record<string, any> = {};
        for (const [k, v] of Object.entries(selectSpec)) {
          if (!v) continue;
          if (k === "_count") projected._count = d._count;
          else projected[k] = d[k];
        }
        return projected;
      });
    }
    return docs;
  }

  private prepareInsertDoc(meta: ModelMeta, rawScalar: Record<string, any>): Document {
    const now = new Date();
    const doc: Record<string, any> = {};
    if (meta.defaults) {
      for (const [k, def] of Object.entries(meta.defaults)) {
        doc[k] = typeof def === "function" ? def() : def;
      }
    }
    for (const [k, v] of Object.entries(rawScalar)) {
      if (v !== undefined) doc[k] = v;
    }
    if (meta.createdAtField && doc[meta.createdAtField] === undefined) {
      doc[meta.createdAtField] = now;
    }
    if (meta.updatedAtField && doc[meta.updatedAtField] === undefined) {
      doc[meta.updatedAtField] = now;
    }
    const mongoDoc: Document = {};
    if (meta.primaryKey) {
      const pkVal = doc[meta.primaryKey] ?? generateId();
      mongoDoc._id = String(pkVal);
      for (const [k, v] of Object.entries(doc)) {
        if (k === meta.primaryKey) continue;
        mongoDoc[k] = serializeValueForField(meta, k, v);
      }
    } else {
      for (const [k, v] of Object.entries(doc)) {
        mongoDoc[k] = serializeValueForField(meta, k, v);
      }
      mongoDoc._id = compositeIdFromRecord(meta, doc);
    }
    return mongoDoc;
  }

  private async runNestedWrites(
    delegateName: string,
    parentRecord: Record<string, any>,
    nested: Array<{ key: string; spec: Record<string, any> }>,
  ) {
    const meta = this.meta(delegateName);
    for (const { key, spec } of nested) {
      const rel = meta.relations[key];
      if (!rel) continue;
      const targetDelegate = this.delegate(rel.targetModel);
      const fkField = rel.kind === "belongsTo" ? rel.targetKey : rel.foreignKey;
      const localVal =
        rel.kind === "belongsTo" ? parentRecord[rel.foreignKey] : parentRecord[rel.localKey];

      if ("create" in spec) {
        const items = Array.isArray(spec.create) ? spec.create : [spec.create];
        for (const item of items) {
          await targetDelegate.create({ data: { ...item, [fkField]: localVal } });
        }
      }
      if ("createMany" in spec && isPlainObject(spec.createMany) && Array.isArray(spec.createMany.data)) {
        const items = spec.createMany.data.map((item: Record<string, any>) => ({
          ...item,
          [fkField]: localVal,
        }));
        if (items.length) {
          await targetDelegate.createMany({
            data: items,
            skipDuplicates: Boolean(spec.createMany.skipDuplicates),
          });
        }
      }
      if ("deleteMany" in spec) {
        const delWhere = isPlainObject(spec.deleteMany) ? spec.deleteMany : {};
        await targetDelegate.deleteMany({ where: { ...delWhere, [fkField]: localVal } });
      }
    }
  }

  delegate(delegateName: string): ModelDelegate {
    const meta = this.meta(delegateName);
    const getColl = async () => (await this.db()).collection(meta.collection);

    const findMany = async (args: Record<string, any> = {}) => {
      const coll = await getColl();
      const filter = await this.resolveFilter(delegateName, args.where);
      let cursor = coll.find(filter, this.opts());
      const sort = this.buildSort(meta, args.orderBy);
      if (sort) cursor = cursor.sort(sort);
      if (typeof args.skip === "number" && args.skip > 0) cursor = cursor.skip(args.skip);
      if (typeof args.take === "number" && args.take >= 0) cursor = cursor.limit(args.take);
      const rawRows = await cursor.toArray();
      const hydrated = rawRows.map((r) => hydrateDoc(meta, r)!);
      return this.hydrateRelations(delegateName, hydrated, {
        include: args.include,
        select: args.select,
      });
    };

    const findFirst = async (args: Record<string, any> = {}) => {
      const rows = await findMany({ ...args, take: 1 });
      return rows[0] ?? null;
    };

    const findUnique = async (args: Record<string, any>) => {
      return findFirst({ ...args, take: 1 });
    };

    const create = async (args: Record<string, any>) => {
      const coll = await getColl();
      const { scalar, nested } = splitRelationAndScalarData(meta, args.data ?? {});
      const mongoDoc = this.prepareInsertDoc(meta, scalar);
      try {
        await coll.insertOne(mongoDoc, this.opts());
      } catch (error) {
        mapMongoError(error);
      }
      const hydrated = hydrateDoc(meta, mongoDoc)!;
      if (nested.length) {
        await this.runNestedWrites(delegateName, hydrated, nested);
      }
      if (args.include || args.select) {
        const keyFilter = meta.primaryKey
          ? { [meta.primaryKey]: hydrated[meta.primaryKey] }
          : Object.fromEntries(
              (meta.compositePrimaryKey ?? []).map((f) => [f, hydrated[f]]),
            );
        return (await findUnique({
          where: keyFilter,
          include: args.include,
          select: args.select,
        }))!;
      }
      return hydrated;
    };

    const createMany = async (args: { data: Record<string, any>[]; skipDuplicates?: boolean }) => {
      if (!args.data?.length) return { count: 0 };
      const coll = await getColl();
      const docs = args.data.map((row) => this.prepareInsertDoc(meta, row));

      let docsToInsert = docs;
      if (args.skipDuplicates) {
        const uniqueIndexes = (meta.indexes ?? [])
          .filter((idx) => idx.options?.unique)
          .map((idx) => ({
            fields: Object.keys(idx.key as Record<string, unknown>),
            hasPartial: Boolean(idx.options?.partialFilterExpression),
          }));

        const orConditions: Record<string, unknown>[] = [];
        const ids = docs.map((d) => d._id).filter((v) => v !== undefined && v !== null);
        if (ids.length) {
          orConditions.push({ _id: { $in: ids } });
        }
        const projection: Record<string, 1> = { _id: 1 };

        const tupleKey = (doc: Record<string, any>, fields: string[]) =>
          fields
            .map((f) => {
              const val = doc[f];
              if (val === undefined) return "U";
              if (val === null) return "N";
              if (val instanceof Date) return `D:${val.getTime()}`;
              return `S:${String(val)}`;
            })
            .join("\u0000");

        const isIndexConstrained = (doc: Record<string, any>, fields: string[], hasPartial: boolean) =>
          !hasPartial || fields.every((f) => doc[f] !== null && doc[f] !== undefined);

        for (const ui of uniqueIndexes) {
          for (const f of ui.fields) projection[f] = 1;
          if (ui.fields.length === 1) {
            const field = ui.fields[0]!;
            const vals = docs
              .filter((d) => isIndexConstrained(d, ui.fields, ui.hasPartial))
              .map((d) => d[field]);
            if (vals.length) {
              orConditions.push({ [field]: { $in: vals } });
            }
          } else {
            for (const d of docs) {
              if (!isIndexConstrained(d, ui.fields, ui.hasPartial)) continue;
              const cond: Record<string, unknown> = {};
              for (const f of ui.fields) cond[f] = d[f] ?? null;
              orConditions.push(cond);
            }
          }
        }

        const existingDocs = orConditions.length
          ? await coll.find({ $or: orConditions }, { projection, ...this.opts() }).toArray()
          : [];

        const seenIds = new Set(existingDocs.map((d) => String(d._id)));
        const seenTuples = uniqueIndexes.map((ui) => {
          const set = new Set<string>();
          for (const d of existingDocs) {
            if (isIndexConstrained(d, ui.fields, ui.hasPartial)) {
              set.add(tupleKey(d, ui.fields));
            }
          }
          return set;
        });

        docsToInsert = [];
        for (const doc of docs) {
          const idKey = String(doc._id);
          if (seenIds.has(idKey)) continue;
          let dup = false;
          for (let i = 0; i < uniqueIndexes.length; i++) {
            const ui = uniqueIndexes[i]!;
            if (!isIndexConstrained(doc, ui.fields, ui.hasPartial)) continue;
            if (seenTuples[i]!.has(tupleKey(doc, ui.fields))) {
              dup = true;
              break;
            }
          }
          if (dup) continue;
          seenIds.add(idKey);
          for (let i = 0; i < uniqueIndexes.length; i++) {
            const ui = uniqueIndexes[i]!;
            if (isIndexConstrained(doc, ui.fields, ui.hasPartial)) {
              seenTuples[i]!.add(tupleKey(doc, ui.fields));
            }
          }
          docsToInsert.push(doc);
        }
        if (!docsToInsert.length) {
          return { count: 0 };
        }
      }

      try {
        const res = await coll.insertMany(docsToInsert, {
          ordered: !args.skipDuplicates || Boolean(this.session),
          ...this.opts(),
        });
        return { count: res.insertedCount };
      } catch (error: any) {
        if (args.skipDuplicates && !this.session && (error?.code === 11000 || error?.writeErrors)) {
          const inserted = error?.result?.insertedCount ?? 0;
          return { count: inserted };
        }
        mapMongoError(error);
      }
    };

    const update = async (args: Record<string, any>) => {
      const coll = await getColl();
      const filter = await this.resolveFilter(delegateName, args.where);
      const existingRaw = await coll.findOne(filter, this.opts());
      if (!existingRaw) {
        throw new MongoClientKnownRequestError("Record to update not found.", { code: "P2025" });
      }
      const { scalar, nested } = splitRelationAndScalarData(meta, args.data ?? {});
      const setObj: Record<string, any> = {};
      const incObj: Record<string, number> = {};

      for (const [k, v] of Object.entries(scalar)) {
        if (v === undefined) continue;
        if (isPlainObject(v) && ("increment" in v || "decrement" in v)) {
          if (typeof v.increment === "number") incObj[k] = (incObj[k] ?? 0) + v.increment;
          if (typeof v.decrement === "number") incObj[k] = (incObj[k] ?? 0) - v.decrement;
        } else {
          setObj[fieldToMongo(meta, k)] = serializeValueForField(meta, k, v);
        }
      }
      if (meta.updatedAtField) {
        setObj[meta.updatedAtField] = new Date();
      }
      const updateOp: Record<string, any> = {};
      if (Object.keys(setObj).length) updateOp.$set = setObj;
      if (Object.keys(incObj).length) updateOp.$inc = incObj;

      if (Object.keys(updateOp).length) {
        try {
          await coll.updateOne({ _id: existingRaw._id }, updateOp, this.opts());
        } catch (error) {
          mapMongoError(error);
        }
      }
      const updatedRaw = await coll.findOne({ _id: existingRaw._id }, this.opts());
      const hydrated = hydrateDoc(meta, updatedRaw)!;
      if (nested.length) {
        await this.runNestedWrites(delegateName, hydrated, nested);
      }
      if (args.include || args.select) {
        const keyFilter = meta.primaryKey
          ? { [meta.primaryKey]: hydrated[meta.primaryKey] }
          : Object.fromEntries(
              (meta.compositePrimaryKey ?? []).map((f) => [f, hydrated[f]]),
            );
        return (await findUnique({
          where: keyFilter,
          include: args.include,
          select: args.select,
        }))!;
      }
      return hydrated;
    };

    const updateMany = async (args: Record<string, any>) => {
      const coll = await getColl();
      const filter = await this.resolveFilter(delegateName, args.where);
      const setObj: Record<string, any> = {};
      const incObj: Record<string, number> = {};
      for (const [k, v] of Object.entries(args.data ?? {})) {
        if (v === undefined) continue;
        if (isPlainObject(v) && ("increment" in v || "decrement" in v)) {
          if (typeof v.increment === "number") incObj[k] = (incObj[k] ?? 0) + v.increment;
          if (typeof v.decrement === "number") incObj[k] = (incObj[k] ?? 0) - v.decrement;
        } else {
          setObj[fieldToMongo(meta, k)] = serializeValueForField(meta, k, v);
        }
      }
      if (meta.updatedAtField) {
        setObj[meta.updatedAtField] = new Date();
      }
      const updateOp: Record<string, any> = {};
      if (Object.keys(setObj).length) updateOp.$set = setObj;
      if (Object.keys(incObj).length) updateOp.$inc = incObj;
      if (!Object.keys(updateOp).length) return { count: 0 };
      try {
        const res = await coll.updateMany(filter, updateOp, this.opts());
        return { count: res.modifiedCount };
      } catch (error) {
        mapMongoError(error);
      }
    };

    const upsert = async (args: Record<string, any>) => {
      const existing = await findUnique({ where: args.where });
      if (existing) {
        return update({
          where: args.where,
          data: args.update,
          include: args.include,
          select: args.select,
        });
      }
      return create({
        data: args.create,
        include: args.include,
        select: args.select,
      });
    };

    const del = async (args: Record<string, any>) => {
      const coll = await getColl();
      const filter = await this.resolveFilter(delegateName, args.where);
      const existing = await coll.findOne(filter, this.opts());
      if (!existing) {
        throw new MongoClientKnownRequestError("Record to delete does not exist.", { code: "P2025" });
      }
      await coll.deleteOne({ _id: existing._id }, this.opts());
      return hydrateDoc(meta, existing)!;
    };

    const deleteMany = async (args: Record<string, any> = {}) => {
      const coll = await getColl();
      const filter = await this.resolveFilter(delegateName, args.where);
      const res = await coll.deleteMany(filter, this.opts());
      return { count: res.deletedCount };
    };

    const count = async (args: Record<string, any> = {}) => {
      const coll = await getColl();
      const filter = await this.resolveFilter(delegateName, args.where);
      return coll.countDocuments(filter, this.opts());
    };

    const aggregate = async (args: Record<string, any>) => {
      const coll = await getColl();
      const filter = await this.resolveFilter(delegateName, args.where);
      const groupStage: Record<string, any> = { _id: null };
      if (args._count) {
        groupStage.__countAll = { $sum: 1 };
      }
      if (isPlainObject(args._sum)) {
        for (const field of Object.keys(args._sum)) {
          if (args._sum[field]) {
            groupStage[`__sum_${field}`] = { $sum: `$${fieldToMongo(meta, field)}` };
          }
        }
      }
      const rows = await coll
        .aggregate([{ $match: filter }, { $group: groupStage }], this.opts())
        .toArray();
      const row = rows[0] ?? {};
      const out: Record<string, any> = {};
      if (args._count) {
        out._count = args._count === true ? (row.__countAll ?? 0) : { _all: row.__countAll ?? 0 };
      }
      if (isPlainObject(args._sum)) {
        out._sum = {};
        for (const field of Object.keys(args._sum)) {
          if (!args._sum[field]) continue;
          const raw = row[`__sum_${field}`];
          out._sum[field] =
            raw === undefined || raw === null
              ? null
              : meta.decimalFields?.includes(field)
                ? toDecimal(raw)
                : Number(raw);
        }
      }
      return out;
    };

    const groupBy = async (args: Record<string, any>) => {
      const coll = await getColl();
      const filter = await this.resolveFilter(delegateName, args.where);
      const byFields: string[] = Array.isArray(args.by) ? args.by : [args.by];
      const idGroup = Object.fromEntries(
        byFields.map((f) => [f, `$${fieldToMongo(meta, f)}`]),
      );
      const groupStage: Record<string, any> = { _id: idGroup };
      if (args._count) groupStage.__countAll = { $sum: 1 };
      if (isPlainObject(args._sum)) {
        for (const f of Object.keys(args._sum)) {
          if (args._sum[f]) groupStage[`__sum_${f}`] = { $sum: `$${fieldToMongo(meta, f)}` };
        }
      }
      const rows = await coll
        .aggregate([{ $match: filter }, { $group: groupStage }], this.opts())
        .toArray();
      return rows.map((row) => {
        const item: Record<string, any> = { ...(row._id as Record<string, any>) };
        if (args._count) item._count = { _all: row.__countAll ?? 0 };
        if (isPlainObject(args._sum)) {
          item._sum = {};
          for (const f of Object.keys(args._sum)) {
            if (args._sum[f]) {
              const raw = row[`__sum_${f}`];
              item._sum[f] =
                raw === undefined || raw === null
                  ? null
                  : meta.decimalFields?.includes(f)
                    ? toDecimal(raw)
                    : Number(raw);
            }
          }
        }
        return item;
      });
    };

    return {
      findUnique,
      findUniqueOrThrow: async (args) => {
        const doc = await findUnique(args);
        if (!doc) {
          throw new MongoClientKnownRequestError("Record not found", { code: "P2025" });
        }
        return doc;
      },
      findFirst,
      findFirstOrThrow: async (args = {}) => {
        const doc = await findFirst(args);
        if (!doc) {
          throw new MongoClientKnownRequestError("Record not found", { code: "P2025" });
        }
        return doc;
      },
      findMany,
      count,
      aggregate,
      groupBy,
      create,
      createMany,
      update,
      updateMany,
      upsert,
      delete: del,
      deleteMany,
    };
  }

  async lock(key: string): Promise<void> {
    const db = await this.db();
    const coll = db.collection("DistributedLock");
    const owner = randomUUID();
    const deadline = Date.now() + 15000;
    while (true) {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30000);
      try {
        const result = await coll.findOneAndUpdate(
          {
            _id: key as any,
            $or: [{ expiresAt: { $lte: now } }, { owner }],
          },
          { $set: { owner, expiresAt, acquiredAt: now } },
          { upsert: true, returnDocument: "after" },
        );
        if (result && result.owner === owner) {
          this.acquiredLocks.push({ key, owner });
          return;
        }
      } catch (error: any) {
        if (error?.code !== 11000) throw error;
      }
      if (Date.now() > deadline) {
        throw new Error(`Timed out acquiring distributed lock for ${key}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  }

  private async releaseLocks(locks: Array<{ key: string; owner: string }>) {
    if (!locks.length) return;
    try {
      const db = await this.db();
      const coll = db.collection("DistributedLock");
      for (const lock of locks) {
        await coll.deleteOne({ _id: lock.key as any, owner: lock.owner });
      }
    } catch {
      // TTL fallback handles cleanup if connection drops
    }
  }

  async nextSequence(name: string): Promise<number> {
    const db = await this.db();
    const res = await db.collection("Counter").findOneAndUpdate(
      { _id: name as any },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: "after", ...this.opts() },
    );
    return Number(res?.seq ?? 1);
  }

  async aggregateRaw<T extends Document = Document>(
    collectionName: string,
    pipeline: Record<string, unknown>[],
  ): Promise<T[]> {
    const db = await this.db();
    return db.collection(collectionName).aggregate<T>(pipeline, this.opts()).toArray();
  }

  async ping(): Promise<void> {
    const db = await this.db();
    await db.command({ ping: 1 });
  }

  async transaction<T>(
    arg: ((tx: DbClient) => Promise<T>) | readonly Promise<unknown>[],
  ): Promise<any> {
    if (Array.isArray(arg)) {
      return Promise.all(arg);
    }
    const fn = arg as (tx: DbClient) => Promise<T>;
    if (this.session) {
      return fn(this.asClient());
    }
    const { client, supportsTransactions } = await this.getContext();
    if (!supportsTransactions) {
      const txEngine = new MongoQueryEngine(this.getContext);
      try {
        return await fn(txEngine.asClient());
      } finally {
        await txEngine.releaseLocks(txEngine.acquiredLocks);
      }
    }
    const session = client.startSession();
    try {
      let output!: T;
      await session.withTransaction(async () => {
        const txEngine = new MongoQueryEngine(this.getContext, session);
        try {
          output = await fn(txEngine.asClient());
        } finally {
          await txEngine.releaseLocks(txEngine.acquiredLocks);
        }
      });
      return output;
    } finally {
      await session.endSession();
    }
  }

  asClient(): DbClient {
    const target: Record<string, any> = {
      $transaction: (arg: any) => this.transaction(arg),
      $lock: (key: string) => this.lock(key),
      $nextSequence: (name: string) => this.nextSequence(name),
      $aggregateRaw: <T extends Document = Document>(c: string, p: Record<string, unknown>[]) =>
        this.aggregateRaw<T>(c, p),
      $ping: () => this.ping(),
      $disconnect: () => disconnectMongo(),
    };
    for (const meta of MODEL_LIST) {
      target[meta.delegateName] = this.delegate(meta.delegateName);
    }
    return target as DbClient;
  }
}

export function createMongoDbClient(): DbClient {
  return new MongoQueryEngine(getMongoContext).asClient();
}
