import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "@/lib/prisma";

const baseURL = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL;

if (!baseURL) {
  throw new Error("BETTER_AUTH_URL or NEXT_PUBLIC_APP_URL must be set.");
}

export const auth = betterAuth({
  baseURL,
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh token every 24h
  },

  user: {
    additionalFields: {
      phone: {
        type: "string",
        required: false,
        input: false, // not settable by client
        returned: true, // include in session
      },
      role: {
        type: "string",
        required: false,
        defaultValue: "STUDENT",
        input: false,
        returned: true,
      },
    },
  },

  trustedOrigins: [baseURL, process.env.NEXT_PUBLIC_APP_URL].filter(
    (origin): origin is string => Boolean(origin),
  ),
});

export type Session = typeof auth.$Infer.Session;
