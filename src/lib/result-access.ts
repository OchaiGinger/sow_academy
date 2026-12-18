import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export function generateStudentResultCode(
  basePassword: string,
  termId: string,
  studentSerial: string,
): string {
  return createHmac("sha256", getCookieSecret())
    .update(`${termId}:${studentSerial}:${basePassword.trim().toUpperCase()}`)
    .digest("hex")
    .slice(0, 16)
    .toUpperCase();
}

export function resultCodesMatch(expected: string, entered: string): boolean {
  const left = Buffer.from(expected.toUpperCase());
  const right = Buffer.from(entered.trim().toUpperCase());
  return left.length === right.length && timingSafeEqual(left, right);
}

const RESULT_ACCESS_COOKIE_TTL_SECONDS = 60 * 60 * 24 * 5; // 5 days

export function createStudentResultSerial() {
  return `S-${randomBytes(8).toString("hex").toUpperCase()}`;
}

function getCookieSecret() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is required for result access cookies.");
  return secret;
}

function sign(payload: string) {
  return createHmac("sha256", getCookieSecret()).update(payload).digest("hex");
}

export function createResultAccessToken(
  studentId: string,
  termId: string,
  currentPassword: string,
) {
  const expiresAt = Math.floor(Date.now() / 1000) + RESULT_ACCESS_COOKIE_TTL_SECONDS;
  const passwordVersion = createHmac("sha256", getCookieSecret())
    .update(currentPassword)
    .digest("hex");
  const payload = Buffer.from(`${studentId}:${termId}:${expiresAt}:${passwordVersion}`).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

// Decode the token payload to read the embedded studentId/termId without
// validating the signature. Used to authorize PDF access by token alone
// (no better-auth session required).
export function decodeResultAccessTokenPayload(
  token: string | undefined,
): { studentId: string; termId: string } | null {
  if (!token) return null;
  const [payload] = token.split(".");
  if (!payload) return null;
  try {
    const decoded = Buffer.from(payload, "base64url").toString("utf8");
    const [studentId, termId] = decoded.split(":");
    if (!studentId || !termId) return null;
    return { studentId, termId };
  } catch {
    return null;
  }
}

export function verifyResultAccessToken(
  token: string | undefined,
  studentId: string,
  termId: string,
  currentPassword: string,
) {
  if (!token) return false;

  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return false;

  let expectedSignature: string;
  try {
    expectedSignature = sign(payload);
  } catch {
    return false;
  }

  const actual = Buffer.from(signature, "hex");
  const expected = Buffer.from(expectedSignature, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;

  try {
    const decoded = Buffer.from(payload, "base64url").toString("utf8");
    const [tokenStudentId, tokenTermId, expiresAt, passwordVersion, extraField] = decoded.split(":");
    const currentPasswordVersion = createHmac("sha256", getCookieSecret())
      .update(currentPassword)
      .digest("hex");
    return tokenStudentId === studentId &&
      tokenTermId === termId &&
      !extraField &&
      passwordVersion === currentPasswordVersion &&
      Number(expiresAt) > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
