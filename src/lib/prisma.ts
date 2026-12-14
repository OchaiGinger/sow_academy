import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const createPrismaClient = () => {
  const connectionString = process.env.DATABASE_URL!;
  const ca = process.env.DATABASE_CA_CERT;
  let adapter: PrismaPg;
  if (ca) {
    const url = new URL(connectionString);
    url.searchParams.delete("sslmode");
    adapter = new PrismaPg({ connectionString: url.toString(), ssl: { ca } });
  } else {
    adapter = new PrismaPg({ connectionString });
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

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
