import { sql } from "./db";

export type SessionRow = {
  id: string;
  completed_at: string | Date;
  duration_seconds: number;
  note: string | null;
};

export type SessionView = {
  id: string;
  completedAt: string;
  durationSeconds: number;
  note: string | null;
};

export type StatsView = {
  totalSeconds: number;
  sessionCount: number;
  startedOn: string | null;
  streak: number;
};

export type CommunityView = {
  totalSeconds: number;
  sessionCount: number;
  meditatorCount: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ZONE = /^[A-Za-z0-9_+\-/]{1,64}$/;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

export function normalizeTimeZone(value: string | null): string {
  if (!value || !ZONE.test(value)) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date());
    return value;
  } catch {
    return "UTC";
  }
}

function toIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function viewSession(row: SessionRow): SessionView {
  return {
    id: row.id,
    completedAt: toIso(row.completed_at),
    durationSeconds: Number(row.duration_seconds),
    note: row.note,
  };
}

export async function listSessions(userId: string): Promise<SessionView[]> {
  const rows = await sql<SessionRow>(
    `select id, completed_at, duration_seconds, note
     from meditation_sessions
     where user_id = $1
     order by completed_at desc
     limit 500`,
    [userId],
  );
  return rows.map(viewSession);
}

export async function loadStats(userId: string, timeZone: string): Promise<StatsView> {
  const totals = await sql<{ total: string | number | null; count: string | number; started: string | Date | null }>(
    `select coalesce(sum(duration_seconds), 0) as total,
            count(*)::int as count,
            min(completed_at) as started
     from meditation_sessions
     where user_id = $1`,
    [userId],
  );
  const days = await sql<{ day: string | Date }>(
    `select distinct (completed_at at time zone $1)::date as day
     from meditation_sessions
     where user_id = $2
     order by day desc`,
    [timeZone, userId],
  );
  const todayRows = await sql<{ today: string | Date }>(`select (now() at time zone $1)::date as today`, [timeZone]);

  const dayKeys = days.map((row) => dayKey(row.day));
  const today = dayKey(todayRows[0]?.today ?? new Date());
  const total = totals[0];
  return {
    totalSeconds: Number(total?.total ?? 0),
    sessionCount: Number(total?.count ?? 0),
    startedOn: total?.started ? toIso(total.started) : null,
    streak: currentStreak(dayKeys, today),
  };
}

export async function loadCommunity(): Promise<CommunityView> {
  const rows = await sql<{ total: string | number | null; count: string | number; meditators: string | number }>(
    `select coalesce(sum(duration_seconds), 0) as total,
            count(*)::int as count,
            count(distinct user_id)::int as meditators
     from meditation_sessions`,
  );
  return {
    totalSeconds: Number(rows[0]?.total ?? 0),
    sessionCount: Number(rows[0]?.count ?? 0),
    meditatorCount: Number(rows[0]?.meditators ?? 0),
  };
}

function dayKey(value: string | Date): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function shiftDay(day: string, delta: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

export function currentStreak(daysDesc: string[], today: string): number {
  if (daysDesc.length === 0) return 0;
  const set = new Set(daysDesc);
  let cursor = set.has(today) ? today : shiftDay(today, -1);
  if (!set.has(cursor)) return 0;
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = shiftDay(cursor, -1);
  }
  return streak;
}

export function parseNote(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== "string") throw new Error("invalid_note");
  const note = value.trim();
  if (note.length === 0) return null;
  if (note.length > 280) throw new Error("invalid_note");
  return note;
}

export function parseDuration(value: unknown): number {
  const duration = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(duration) || duration < 1 || duration > 43200) {
    throw new Error("invalid_duration");
  }
  return duration;
}

export function parseCompletedAt(value: unknown): Date {
  if (typeof value !== "string") throw new Error("invalid_date");
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("invalid_date");
  const min = Date.parse("2000-01-01T00:00:00Z");
  const max = Date.now() + 24 * 60 * 60 * 1000;
  if (date.getTime() < min || date.getTime() > max) throw new Error("invalid_date");
  return date;
}
