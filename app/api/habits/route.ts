import { csrfAllowed, json, rateLimit, readJson, requireUser } from "@/lib/guard";
import { isDateKey, isHabitKey, parseHabitRows, ensureHabitRows, listHabitChecks, replaceHabitRows, setHabitCheck } from "@/lib/habits";
import { normalizeTimeZone } from "@/lib/sessions";
import { listWeights, todayInZone } from "@/lib/weights";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function rangeFrom(url: URL, today: string): { from: string; to: string } {
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (isDateKey(from) && isDateKey(to) && from <= to) return { from, to };
  return { from: today, to: today };
}

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const url = new URL(request.url);
  const timeZone = normalizeTimeZone(url.searchParams.get("tz"));
  const today = await todayInZone(timeZone);
  const { from, to } = rangeFrom(url, today);
  const [rows, checks, weights] = await Promise.all([
    ensureHabitRows(user.id),
    listHabitChecks(user.id, from, to),
    listWeights(user.id),
  ]);
  return json({
    today,
    rows,
    checks,
    weights: weights.filter((entry) => entry.date >= from && entry.date <= to),
  });
}

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("habit-save", 120, 15, user.id))) {
    return json({ error: "Too many saves. Try again later." }, 429);
  }

  let body: unknown;
  try {
    body = await readJson(request, 8192);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};

  try {
    if (record.rows !== undefined) {
      const rows = await replaceHabitRows(user.id, parseHabitRows(record.rows));
      return json({ rows });
    }
    if (!isHabitKey(record.habitKey) || record.habitKey === "weight" || !isDateKey(record.date)) {
      return json({ error: "Invalid request" }, 400);
    }
    const timeZone = normalizeTimeZone(typeof record.timeZone === "string" ? record.timeZone : null);
    const today = await todayInZone(timeZone);
    if (record.date > today) return json({ error: "Invalid request" }, 400);
    await setHabitCheck(user.id, record.habitKey, record.date, record.checked !== false);
    return json({ ok: true });
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
}
