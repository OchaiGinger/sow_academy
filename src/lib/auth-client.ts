import { createAuthClient } from "better-auth/react";

const browserUrl =
  typeof window !== "undefined" ? window.location.origin : undefined;

export const authClient = createAuthClient({
  baseURL:
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.BETTER_AUTH_URL ??
    browserUrl ??
    "http://localhost:3000",
});

export const { signIn, signUp, signOut, useSession, getSession } = authClient;
