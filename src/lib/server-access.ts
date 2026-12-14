import { cache } from "react";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";

export const getCurrentSession = cache(async function getCurrentSession() {
  return auth.api.getSession({ headers: await headers() });
});

export async function requireAuthenticatedSession() {
  const session = await getCurrentSession();
  if (!session) throw new Error("Authentication required");
  return session;
}

export async function requireUserRole(allowedRoles: readonly string[]) {
  const session = await requireAuthenticatedSession();
  const role = String(session.user.role).toUpperCase();
  if (!allowedRoles.includes(role)) throw new Error("Insufficient permissions");
  return session;
}

export async function requirePageRole(
  allowedRoles: readonly string[],
  deniedRedirect?: string,
) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");

  const role = String(session.user.role).toUpperCase();
  if (!allowedRoles.includes(role)) {
    if (deniedRedirect) redirect(deniedRedirect);
    notFound();
  }

  return session;
}

export async function authorizeApiRole(allowedRoles: readonly string[]) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const role = String(session.user.role).toUpperCase();
  if (!allowedRoles.includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return null;
}
