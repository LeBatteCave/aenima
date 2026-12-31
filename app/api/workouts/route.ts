import { csrfAllowed, json, rateLimit, requireUser } from "@/lib/guard";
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
  const [active, workouts, weekly, exerciseNames] = await Promise.all([
    getActiveWorkout(user.id),
    listWorkouts(user.id),
    loadWeeklyTraining(user.id, timeZone),
    listExerciseNames(user.id),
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

  const active = await startWorkout(user.id);
  return json({ active }, 201);
}
