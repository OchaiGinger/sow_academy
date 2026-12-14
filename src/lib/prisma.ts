import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getCloudflareContext } from "@opennextjs/cloudflare";

type HyperdriveBinding = {
  connectionString: string;
};

type CloudflareEnvWithHyperdrive = CloudflareEnv & {
  HYPERDRIVE?: HyperdriveBinding;
};

const isProductionBuild = process.env.NEXT_PHASE === "phase-production-build";

const getDatabaseConnection = () => {
  if (process.env.NODE_ENV === "production" && !isProductionBuild) {
    const { env } = getCloudflareContext();
    const connectionString = (env as CloudflareEnvWithHyperdrive).HYPERDRIVE
      ?.connectionString;

    if (!connectionString) {
      throw new Error("The HYPERDRIVE binding is required in the Worker runtime.");
    }

    return { connectionString, useHyperdrive: true };
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required for local development and builds.");
  }

  return { connectionString, useHyperdrive: false };
};

const createPrismaClient = () => {
  const { connectionString, useHyperdrive } = getDatabaseConnection();
  const ca = useHyperdrive ? undefined : process.env.DATABASE_CA_CERT;
  let adapter: PrismaPg;
  if (ca) {
    const url = new URL(connectionString);
    url.searchParams.delete("sslmode");
    adapter = new PrismaPg({
      connectionString: url.toString(),
      ssl: { ca },
      max: 1,
    });
  } else {
    adapter = new PrismaPg({ connectionString, max: 1 });
  }

  const client = new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

  // Handle connection errors
  client.$on("error", (e) => {
    console.error("Prisma Client Error:", e);
  });

  return client;
};

const globalForPrisma = globalThis as typeof globalThis & {
  __sowAcademyPrisma?: PrismaClient;
};

const getPrismaClient = () =>
  (globalForPrisma.__sowAcademyPrisma ??= createPrismaClient());

export const db = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getPrismaClient();
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
