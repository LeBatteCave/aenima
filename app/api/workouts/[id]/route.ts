import { csrfAllowed, json, rateLimit, requireUser } from "@/lib/guard";
import { normalizeTimeZone } from "@/lib/sessions";
import { deleteWorkout, getWorkout, listWorkouts, loadWeeklyTraining } from "@/lib/workouts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  const workout = await getWorkout(user.id, id);
  if (!workout) return json({ error: "Not found" }, 404);
  return json({ workout });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("workout-delete", 40, 15, user.id))) {
    return json({ error: "Too many deletes. Try again later." }, 429);
  }

  const { id } = await context.params;
  const deleted = await deleteWorkout(user.id, id);
  if (!deleted) return json({ error: "Not found" }, 404);

  const url = new URL(request.url);
  const timeZone = normalizeTimeZone(url.searchParams.get("tz"));
  const [workouts, weekly] = await Promise.all([listWorkouts(user.id), loadWeeklyTraining(user.id, timeZone)]);
  return json({ ok: true, workouts, weekly });
}
