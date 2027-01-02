import { csrfAllowed, json, rateLimit, readJson, requireUser } from "@/lib/guard";
import { saveIntervalSession } from "@/lib/intervals";
import { normalizeTimeZone } from "@/lib/sessions";
import { sessionKind } from "@/lib/session-kind";
import { listExerciseNames, listWorkouts, loadWeeklyTraining } from "@/lib/workouts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("interval-complete", 40, 15, user.id))) {
    return json({ error: "Too many saves. Try again later." }, 429);
  }

  let body: unknown;
  try {
    body = await readJson(request);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const name = typeof record.name === "string" ? record.name : "";
  const durationSeconds = typeof record.durationSeconds === "number" ? record.durationSeconds : Number(record.durationSeconds);

  try {
    const url = new URL(request.url);
    const kind = sessionKind(url.searchParams.get("kind"));
    const session = await saveIntervalSession(user.id, { name, durationSeconds }, kind);
    const timeZone = normalizeTimeZone(url.searchParams.get("tz"));
    const [workouts, weekly, exerciseNames] = await Promise.all([
      listWorkouts(user.id, kind),
      loadWeeklyTraining(user.id, timeZone, kind),
      listExerciseNames(user.id, kind),
    ]);
    return json({ session, workouts, weekly, exerciseNames }, 201);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
}
