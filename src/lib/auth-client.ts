import { createAuthClient } from "better-auth/react";

const browserUrl =
  typeof window !== "undefined" ? window.location.origin : undefined;

export const authClient = createAuthClient({
  baseURL:
    browserUrl ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.BETTER_AUTH_URL ??
    "http://localhost:3000",
});

export const { signIn, signUp, signOut, useSession, getSession } = authClient;
