import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getCloudflareContext } from "@opennextjs/cloudflare";

const isProductionBuild = process.env.NEXT_PHASE === "phase-production-build";
const isWorkerRuntime =
  process.env.NODE_ENV === "production" &&
  !isProductionBuild &&
  process.env.CLOUDFLARE_WORKER === "true";
const poolOptions = {
  max: 15,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
};
const localRequestScope = {};
const prismaClientsByRequest = new WeakMap<object, PrismaClient>();

const getRuntimeContext = () => {
  if (isWorkerRuntime) {
    const { env, ctx } = getCloudflareContext();
    return {
      scope: ctx,
      connectionString: (env as Cloudflare.Env).HYPERDRIVE?.connectionString,
      useHyperdrive: true,
    };
  }

  return {
    scope: localRequestScope,
    connectionString: undefined,
    useHyperdrive: false,
  };
};

export const getPrismaRequestScope = () => getRuntimeContext().scope;

const createPrismaClient = (connectionString: string, useHyperdrive: boolean) => {
  const ca = useHyperdrive ? undefined : process.env.DATABASE_CA_CERT;
  let adapter: PrismaPg;
  if (ca) {
    const url = new URL(connectionString);
    url.searchParams.delete("sslmode");
    adapter = new PrismaPg({
      connectionString: url.toString(),
      ssl: { ca },
      ...poolOptions,
    });
  } else {
    adapter = new PrismaPg({
      connectionString,
      ...poolOptions,
    });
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

export function getPrisma() {
  const runtime = getRuntimeContext();
  const cached = prismaClientsByRequest.get(runtime.scope);
  if (cached) return cached;

  if (runtime.useHyperdrive && !runtime.connectionString) {
    throw new Error("The HYPERDRIVE binding is required in the Worker runtime.");
  }

  const connectionString = runtime.connectionString ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      runtime.useHyperdrive
        ? "The HYPERDRIVE binding is required in the Worker runtime."
        : "DATABASE_URL is required for local development and builds.",
    );
  }

  const client = createPrismaClient(connectionString, runtime.useHyperdrive);
  prismaClientsByRequest.set(runtime.scope, client);
  return client;
}

export const db = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getPrisma();
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
