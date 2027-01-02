import { csrfAllowed, json, rateLimit, requireUser } from "@/lib/guard";
import { sessionKind } from "@/lib/session-kind";
import { normalizeTimeZone } from "@/lib/sessions";
import { listExerciseNames, listWorkouts, loadWeeklyTraining, stopWorkout } from "@/lib/workouts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("workout-stop", 40, 15, user.id))) {
    return json({ error: "Too many saves. Try again later." }, 429);
  }

  const url = new URL(request.url);
  const kind = sessionKind(url.searchParams.get("kind"));
  const workout = await stopWorkout(user.id, kind);
  if (!workout) return json({ error: "Not found" }, 404);

  const timeZone = normalizeTimeZone(url.searchParams.get("tz"));
  const [workouts, weekly, exerciseNames] = await Promise.all([
    listWorkouts(user.id, kind),
    loadWeeklyTraining(user.id, timeZone, kind),
    listExerciseNames(user.id, kind),
  ]);
  return json({ workout, workouts, weekly, exerciseNames });
}
