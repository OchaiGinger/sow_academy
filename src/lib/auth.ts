import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db, getPrismaRequestScope } from "@/lib/prisma";
import { getAppUrl, normalizeAppUrl } from "@/lib/app-url";

const baseURL = getAppUrl();

const createAuth = () =>
  betterAuth({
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

    trustedOrigins: [
      baseURL,
      process.env.NEXT_PUBLIC_APP_URL
        ? normalizeAppUrl(process.env.NEXT_PUBLIC_APP_URL)
        : undefined,
    ].filter((origin): origin is string => Boolean(origin)),
  });

type Auth = ReturnType<typeof createAuth>;

const authByRequest = new WeakMap<object, Auth>();

export const getAuth = () => {
  const scope = getPrismaRequestScope();
  const cached = authByRequest.get(scope);
  if (cached) return cached;

  const instance = createAuth();
  authByRequest.set(scope, instance);
  return instance;
};

export const auth = new Proxy({} as Auth, {
  get(_target, property) {
    const instance = getAuth();
    const value = Reflect.get(instance, property, instance);

    if (property === "api" && typeof value === "object" && value !== null) {
      return new Proxy(value, {
        get(api, apiProperty) {
          const apiValue = Reflect.get(api, apiProperty, api);
          return typeof apiValue === "function" ? apiValue.bind(api) : apiValue;
        },
      });
    }

    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export type Session = typeof auth.$Infer.Session;
