import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export function generateStudentResultCode(
  basePassword: string,
  termId: string,
  studentSerial: string,
): string {
  return createHmac("sha256", basePassword.trim().toUpperCase())
    .update(`${termId}:${studentSerial}`)
    .digest("hex")
    .slice(0, 12)
    .toUpperCase();
}

export function resultCodesMatch(expected: string, entered: string): boolean {
  const left = Buffer.from(expected.toUpperCase());
  const right = Buffer.from(entered.trim().toUpperCase());
  return left.length === right.length && timingSafeEqual(left, right);
}

const RESULT_ACCESS_COOKIE_TTL_SECONDS = 60 * 60;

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

export function createResultAccessToken(studentId: string, termId: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + RESULT_ACCESS_COOKIE_TTL_SECONDS;
  const payload = Buffer.from(`${studentId}:${termId}:${expiresAt}`).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyResultAccessToken(
  token: string | undefined,
  studentId: string,
  termId: string,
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
    const [tokenStudentId, tokenTermId, expiresAt, extraField] = decoded.split(":");
    return tokenStudentId === studentId &&
      tokenTermId === termId &&
      !extraField &&
      Number(expiresAt) > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
