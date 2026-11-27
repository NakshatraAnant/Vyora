/**
 * Object storage for uploaded media. Binaries never go into Postgres.
 *   local — files under STORAGE_LOCAL_DIR (development / single-server hosting)
 *   s3    — any S3-compatible bucket (Cloudflare R2, AWS S3, Supabase Storage S3 API)
 */
import { env } from "../env.server";

export interface StorageDriver {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<{ body: Uint8Array; contentType?: string | undefined } | null>;
  delete(key: string): Promise<void>;
}

const SAFE_KEY = /^[a-z0-9][a-z0-9/_\-.]{0,200}$/;
function assertKey(key: string) {
  if (!SAFE_KEY.test(key) || key.includes("..")) throw new Error("Invalid storage key");
}

function localDriver(dir: string): StorageDriver {
  const fsP = import("node:fs/promises");
  const pathP = import("node:path");
  const resolve = async (key: string) => {
    assertKey(key);
    const path = await pathP;
    const root = path.resolve(dir);
    const full = path.resolve(root, key);
    if (!full.startsWith(root + path.sep)) throw new Error("Invalid storage key");
    return { full, path };
  };
  return {
    async put(key, body) {
      const fs = await fsP;
      const { full, path } = await resolve(key);
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.writeFile(full, body);
    },
    async get(key) {
      const fs = await fsP;
      const { full } = await resolve(key);
      try {
        return { body: new Uint8Array(await fs.readFile(full)) };
      } catch (e) {
        if ((e as { code?: string }).code === "ENOENT") return null;
        throw e;
      }
    },
    async delete(key) {
      const fs = await fsP;
      const { full } = await resolve(key);
      await fs.rm(full, { force: true });
    },
  };
}

function s3Driver(): StorageDriver {
  const cfg = env();
  const clientP = import("aws4fetch").then(
    ({ AwsClient }) =>
      new AwsClient({
        accessKeyId: cfg.S3_ACCESS_KEY_ID!,
        secretAccessKey: cfg.S3_SECRET_ACCESS_KEY!,
        region: cfg.S3_REGION,
        service: "s3",
      }),
  );
  const url = (key: string) => {
    assertKey(key);
    return `${cfg.S3_ENDPOINT!.replace(/\/+$/, "")}/${cfg.S3_BUCKET}/${key}`;
  };
  return {
    async put(key, body, contentType) {
      const c = await clientP;
      const r = await c.fetch(url(key), {
        method: "PUT",
        body: body as unknown as BodyInit,
        headers: { "content-type": contentType },
      });
      if (!r.ok) throw new Error(`Storage upload failed (${r.status})`);
    },
    async get(key) {
      const c = await clientP;
      const r = await c.fetch(url(key));
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`Storage read failed (${r.status})`);
      return {
        body: new Uint8Array(await r.arrayBuffer()),
        contentType: r.headers.get("content-type") ?? undefined,
      };
    },
    async delete(key) {
      const c = await clientP;
      const r = await c.fetch(url(key), { method: "DELETE" });
      if (!r.ok && r.status !== 404) throw new Error(`Storage delete failed (${r.status})`);
    },
  };
}

let driver: StorageDriver | undefined;
let override: StorageDriver | undefined;
export function storage(): StorageDriver {
  if (override) return override;
  driver ??= env().STORAGE_DRIVER === "s3" ? s3Driver() : localDriver(env().STORAGE_LOCAL_DIR);
  return driver;
}

export function memoryStorageForTests(): StorageDriver {
  const m = new Map<string, Uint8Array>();
  return {
    async put(k, b) {
      m.set(k, b);
    },
    async get(k) {
      const b = m.get(k);
      return b ? { body: b } : null;
    },
    async delete(k) {
      m.delete(k);
    },
  };
}
export function setStorageForTests(s: StorageDriver | undefined) {
  override = s;
}
