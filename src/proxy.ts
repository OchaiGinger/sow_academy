import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

const PUBLIC_ROUTES = [
  "/login",
  "/api/setup",
  "/api/auth",
  "/api/payments/webhook",
  "/api/uploadthing",
  "/api/health",
  "/logo.svg",
];

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  if (getSessionCookie(request)) return NextResponse.next();

  const loginUrl = new URL("/login", request.url);
  if (pathname !== "/" && !pathname.includes(".")) {
    loginUrl.searchParams.set("callbackUrl", pathname);
  }

  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/((?!api/auth|api/uploadthing|_next/static|_next/image|favicon.ico|.*\\..*|api/payments/webhook|api/health).*)",
  ],
};
