import { sql, withTransaction } from "./db";
import { requestUser } from "./auth";
import type { AppUser } from "./users";

const WINDOW_MS = 15 * 60 * 1000;

type AttemptRow = {
  fail_count: number;
  window_started_at: string | Date;
  locked_until: string | Date | null;
};

export function csrfAllowed(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return true;
  if (site) return false;
  const origin = request.headers.get("origin");
  return Boolean(origin && origin !== "null");
}

function asTime(value: string | Date | null | undefined): number {
  if (!value) return 0;
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

function lockMsFor(count: number, account: boolean): number {
  if (account) {
    if (count >= 8) return 15 * 60 * 1000;
    if (count >= 5) return 30 * 1000;
    return 0;
  }
  if (count >= 20) return 60 * 60 * 1000;
  if (count >= 12) return 15 * 60 * 1000;
  if (count >= 8) return 2 * 60 * 1000;
  if (count >= 5) return 30 * 1000;
  return 0;
}

async function readAttempt(key: string): Promise<AttemptRow | null> {
  const rows = await sql<AttemptRow>(
    `select fail_count, window_started_at, locked_until from auth_attempts where key = $1`,
    [key],
  );
  return rows[0] ?? null;
}

export async function authLocked(keys: string[]): Promise<boolean> {
  const now = Date.now();
  for (const key of keys) {
    const row = await readAttempt(key);
    if (row && asTime(row.locked_until) > now) return true;
  }
  return false;
}

export async function recordAuthFailure(keys: Array<{ key: string; account: boolean }>): Promise<void> {
  await withTransaction(async (query) => {
    const now = Date.now();
    for (const item of keys) {
      await query(
        `insert into auth_attempts (key, fail_count, window_started_at, locked_until)
         values ($1, 0, now(), null)
         on conflict (key) do nothing`,
        [item.key],
      );
      const rows = await query<AttemptRow>(
        `select fail_count, window_started_at, locked_until
         from auth_attempts
         where key = $1
         for update`,
        [item.key],
      );
      const row = rows[0];
      const windowStart = asTime(row?.window_started_at);
      const expired = !row || now - windowStart > WINDOW_MS;
      const nextCount = expired ? 1 : Number(row.fail_count) + 1;
      const lockMs = lockMsFor(nextCount, item.account);
      const lockedUntil = lockMs > 0 ? new Date(now + lockMs).toISOString() : null;
      await query(
        `update auth_attempts
         set fail_count = $2,
             window_started_at = case when $3 then now() else window_started_at end,
             locked_until = $4
         where key = $1`,
        [item.key, nextCount, expired, lockedUntil],
      );
    }
  });
}

export async function clearAccountFailures(usernameKey: string): Promise<void> {
  await sql(`delete from auth_attempts where key = $1`, [usernameKey]);
}

export async function rateLimit(bucket: string, limit: number, windowMinutes: number, scope: string): Promise<boolean> {
  return withTransaction(async (query) => {
    const key = `${bucket}:${scope}`.slice(0, 120);
    await query(
      `insert into auth_attempts (key, fail_count, window_started_at, locked_until)
       values ($1, 0, now(), null)
       on conflict (key) do nothing`,
      [key],
    );
    const rows = await query<AttemptRow>(
      `select fail_count, window_started_at, locked_until from auth_attempts where key = $1 for update`,
      [key],
    );
    const row = rows[0];
    const expired = !row || Date.now() - asTime(row.window_started_at) > windowMinutes * 60 * 1000;
    const nextCount = expired ? 1 : Number(row.fail_count) + 1;
    await query(
      `update auth_attempts
       set fail_count = $2,
           window_started_at = case when $3 then now() else window_started_at end
       where key = $1`,
      [key, nextCount, expired],
    );
    return nextCount <= limit;
  });
}

export async function requireUser(request: Request): Promise<AppUser | Response> {
  const user = await requestUser(request);
  if (user) return user;
  return Response.json({ error: "Locked" }, { status: 401, headers: { "cache-control": "no-store" } });
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

export async function readJson(request: Request, maxBytes = 4096): Promise<unknown> {
  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader) {
    const length = Number(lengthHeader);
    if (!Number.isFinite(length) || length > maxBytes) throw new Error("too_large");
  }
  const reader = request.body?.getReader();
  if (!reader) return {};
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new Error("too_large");
    }
    chunks.push(value);
  }
  const text = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8");
  if (text.trim() === "") return {};
  return JSON.parse(text) as unknown;
}
