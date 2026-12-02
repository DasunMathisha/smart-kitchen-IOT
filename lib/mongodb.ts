import dns from "node:dns";
import mongoose from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.mongooseCache ?? {
  conn: null,
  promise: null,
};

globalThis.mongooseCache = cached;

/**
 * Resolves a mongodb+srv:// URI to a direct mongodb:// seedlist URI using an
 * isolated DNS resolver when the host's c-ares default points only to loopback.
 */
async function resolveConnectionUri(mongoUri: string): Promise<string> {
  if (!mongoUri.startsWith("mongodb+srv://")) {
    return mongoUri;
  }

  try {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);

    const resolver = new dns.promises.Resolver();
    resolver.setServers(["8.8.8.8", "1.1.1.1"]);

    const parsed = new URL(mongoUri);
    const srvRecords = await resolver.resolveSrv(
      `_mongodb._tcp.${parsed.hostname}`
    );
    if (!srvRecords.length) {
      return mongoUri;
    }

    let txtParams = "";
    try {
      const txtRecords = await resolver.resolveTxt(parsed.hostname);
      txtParams = txtRecords.flat().join("&");
    } catch {
      // TXT record is optional
    }

    const mergedParams = new URLSearchParams(txtParams);
    parsed.searchParams.forEach((value, key) => {
      mergedParams.set(key, value);
    });
    if (!mergedParams.has("tls") && !mergedParams.has("ssl")) {
      mergedParams.set("tls", "true");
    }

    const auth = parsed.username
      ? `${parsed.username}${parsed.password ? `:${parsed.password}` : ""}@`
      : "";
    const hosts = srvRecords.map((r) => `${r.name}:${r.port}`).join(",");
    const pathname =
      parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "/";

    return `mongodb://${auth}${hosts}${pathname}?${mergedParams.toString()}`;
  } catch (err) {
    console.warn("[mongodb] SRV fallback resolution failed:", err);
    return mongoUri;
  }
}

export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cached.conn) {
    return cached.conn;
  }

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error(
      "MONGODB_URI is not defined. Please add it to your .env.local file."
    );
  }

  if (!cached.promise) {
    cached.promise = resolveConnectionUri(mongoUri).then((resolvedUri) =>
      mongoose.connect(resolvedUri, {
        bufferCommands: false,
      })
    );
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}
