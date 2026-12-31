import { csrfAllowed, json, rateLimit, requireUser } from "@/lib/guard";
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

  const workout = await stopWorkout(user.id);
  if (!workout) return json({ error: "Not found" }, 404);

  const url = new URL(request.url);
  const timeZone = normalizeTimeZone(url.searchParams.get("tz"));
  const [workouts, weekly, exerciseNames] = await Promise.all([
    listWorkouts(user.id),
    loadWeeklyTraining(user.id, timeZone),
    listExerciseNames(user.id),
  ]);
  return json({ workout, workouts, weekly, exerciseNames });
}
