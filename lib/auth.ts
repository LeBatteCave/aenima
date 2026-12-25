import { createHash, randomBytes, randomUUID } from "node:crypto";
import { sql } from "./db";
import { ensureAppReady, getUserById, type AppUser } from "./users";

export const SESSION_COOKIE = "aenima_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 365;

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export async function issueSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000).toISOString();
  await sql(
    `insert into auth_sessions (id, user_id, token_hash, expires_at)
     values ($1, $2, $3, $4)`,
    [randomUUID(), userId, hashToken(token), expiresAt],
  );
  return token;
}

export async function getSessionUser(token: string | undefined): Promise<AppUser | null> {
  if (!token || token.length < 20 || token.length > 128) return null;
  await ensureAppReady();
  const rows = await sql<{ user_id: string }>(
    `select user_id from auth_sessions
     where token_hash = $1
       and revoked_at is null
       and expires_at > now()
     limit 1`,
    [hashToken(token)],
  );
  const userId = rows[0]?.user_id;
  if (!userId) return null;
  return getUserById(userId);
}

export async function revokeSessionToken(token: string | undefined): Promise<void> {
  if (!token || token.length < 20 || token.length > 128) return;
  await sql(
    `update auth_sessions
     set revoked_at = now()
     where token_hash = $1
       and revoked_at is null`,
    [hashToken(token)],
  );
}

export async function revokeUserSessions(userId: string): Promise<void> {
  await sql(
    `update auth_sessions
     set revoked_at = now()
     where user_id = $1
       and revoked_at is null`,
    [userId],
  );
}

export async function revokeOtherSessions(userId: string, currentToken: string | undefined): Promise<void> {
  if (!currentToken || currentToken.length < 20 || currentToken.length > 128) {
    await revokeUserSessions(userId);
    return;
  }
  await sql(
    `update auth_sessions
     set revoked_at = now()
     where user_id = $1
       and token_hash <> $2
       and revoked_at is null`,
    [userId, hashToken(currentToken)],
  );
}

export function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    if (trimmed.slice(0, eq) === name) return decodeURIComponent(trimmed.slice(eq + 1));
  }
  return undefined;
}

export async function requestUser(request: Request): Promise<AppUser | null> {
  const value = readCookie(request.headers.get("cookie"), SESSION_COOKIE);
  return getSessionUser(value);
}

export function cookieSecure(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwarded) return forwarded === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function sessionCookieHeader(value: string, request: Request, maxAge = SESSION_MAX_AGE): string {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(value)}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (cookieSecure(request)) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookieHeader(request: Request): string {
  return sessionCookieHeader("", request, 0);
}
