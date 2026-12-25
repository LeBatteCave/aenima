import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import { csrfAllowed, json, rateLimit, readJson, requireUser } from "@/lib/guard";
import {
  listSessions,
  loadCommunity,
  loadStats,
  normalizeTimeZone,
  parseCompletedAt,
  parseDuration,
  parseNote,
  viewSession,
  type SessionRow,
} from "@/lib/sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;

  const url = new URL(request.url);
  const timeZone = normalizeTimeZone(url.searchParams.get("tz"));
  const [sessions, stats, community] = await Promise.all([
    listSessions(user.id),
    loadStats(user.id, timeZone),
    loadCommunity(),
  ]);
  return json({ user, sessions, stats, community });
}

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("save", 60, 15, user.id))) {
    return json({ error: "Too many saves. Try again later." }, 429);
  }

  let body: unknown;
  try {
    body = await readJson(request);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "Invalid request" }, 400);

  try {
    const record = body as Record<string, unknown>;
    const completedAt = parseCompletedAt(record.completedAt ?? record.startedAt);
    const durationSeconds = parseDuration(record.durationSeconds);
    const note = parseNote(record.note);
    const id = randomUUID();
    const rows = await sql<SessionRow>(
      `insert into meditation_sessions (id, user_id, completed_at, duration_seconds, note)
       values ($1, $2, $3, $4, $5)
       returning id, completed_at, duration_seconds, note`,
      [id, user.id, completedAt.toISOString(), durationSeconds, note],
    );
    const timeZone = normalizeTimeZone(typeof record.timeZone === "string" ? record.timeZone : null);
    const [stats, community] = await Promise.all([loadStats(user.id, timeZone), loadCommunity()]);
    return json({ session: viewSession(rows[0]), stats, community }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("invalid_")) return json({ error: "Invalid session" }, 400);
    throw error;
  }
}
