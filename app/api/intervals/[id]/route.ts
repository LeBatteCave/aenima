import { csrfAllowed, json, rateLimit, readJson, requireUser } from "@/lib/guard";
import {
  deleteIntervalWorkout,
  listIntervalWorkouts,
  parseIntervalWorkoutInput,
  updateIntervalWorkout,
} from "@/lib/intervals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("interval-save", 40, 15, user.id))) {
    return json({ error: "Too many saves. Try again later." }, 429);
  }

  let body: unknown;
  try {
    body = await readJson(request, 16384);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }

  const { id } = await context.params;
  try {
    const workout = await updateIntervalWorkout(user.id, id, parseIntervalWorkoutInput(body));
    if (!workout) return json({ error: "Not found" }, 404);
    const workouts = await listIntervalWorkouts(user.id);
    return json({ workout, workouts });
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("interval-delete", 40, 15, user.id))) {
    return json({ error: "Too many deletes. Try again later." }, 429);
  }

  const { id } = await context.params;
  const deleted = await deleteIntervalWorkout(user.id, id);
  if (!deleted) return json({ error: "Not found" }, 404);
  const workouts = await listIntervalWorkouts(user.id);
  return json({ ok: true, workouts });
}
