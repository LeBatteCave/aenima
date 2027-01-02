import { csrfAllowed, json, rateLimit, requireUser } from "@/lib/guard";
import { sessionKind } from "@/lib/session-kind";
import { normalizeTimeZone } from "@/lib/sessions";
import { deleteWorkout, getWorkout, listWorkouts, loadWeeklyTraining } from "@/lib/workouts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id } = await context.params;
  const workout = await getWorkout(user.id, id, sessionKind(new URL(request.url).searchParams.get("kind")));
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
  const url = new URL(request.url);
  const kind = sessionKind(url.searchParams.get("kind"));
  const deleted = await deleteWorkout(user.id, id, kind);
  if (!deleted) return json({ error: "Not found" }, 404);

  const timeZone = normalizeTimeZone(url.searchParams.get("tz"));
  const [workouts, weekly] = await Promise.all([listWorkouts(user.id, kind), loadWeeklyTraining(user.id, timeZone, kind)]);
  return json({ ok: true, workouts, weekly });
}
