import { csrfAllowed, json, rateLimit, requireUser } from "@/lib/guard";
import { sessionKind } from "@/lib/session-kind";
import { normalizeTimeZone } from "@/lib/sessions";
import {
  getActiveWorkout,
  listExerciseNames,
  listWorkouts,
  loadWeeklyTraining,
  startWorkout,
} from "@/lib/workouts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;

  const url = new URL(request.url);
  const timeZone = normalizeTimeZone(url.searchParams.get("tz"));
  const kind = sessionKind(url.searchParams.get("kind"));
  const [active, workouts, weekly, exerciseNames] = await Promise.all([
    getActiveWorkout(user.id, kind),
    listWorkouts(user.id, kind),
    loadWeeklyTraining(user.id, timeZone, kind),
    listExerciseNames(user.id, kind),
  ]);
  return json({ active, workouts, weekly, exerciseNames });
}

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("workout-start", 40, 15, user.id))) {
    return json({ error: "Too many saves. Try again later." }, 429);
  }

  const kind = sessionKind(new URL(request.url).searchParams.get("kind"));
  const active = await startWorkout(user.id, kind);
  return json({ active }, 201);
}
