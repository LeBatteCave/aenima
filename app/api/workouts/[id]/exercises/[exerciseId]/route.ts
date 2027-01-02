import { csrfAllowed, json, rateLimit, readJson, requireUser } from "@/lib/guard";
import { isWeightUnit, unitToKg } from "@/lib/units";
import {
  deleteExercise,
  getWorkout,
  listExerciseNames,
  workoutKind,
  parseExerciseName,
  parseExerciseWeightKg,
  parsePositiveInt,
  updateExercise,
} from "@/lib/workouts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readExercise(body: unknown) {
  if (!body || typeof body !== "object") throw new Error("invalid_exercise");
  const record = body as Record<string, unknown>;
  const name = parseExerciseName(record.name);
  const sets = parsePositiveInt(record.sets, 100);
  const reps = parsePositiveInt(record.reps, 1000);
  const unit = isWeightUnit(record.unit) ? record.unit : null;
  if (!unit) throw new Error("invalid_exercise");
  const entered = typeof record.weight === "number" ? record.weight : Number(record.weight);
  if (!Number.isFinite(entered) || entered < 0) throw new Error("invalid_exercise");
  const weightKg = parseExerciseWeightKg(unitToKg(entered, unit));
  return { name, sets, reps, weightKg };
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string; exerciseId: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("exercise-save", 80, 15, user.id))) {
    return json({ error: "Too many saves. Try again later." }, 429);
  }

  let body: unknown;
  try {
    body = await readJson(request);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }

  try {
    const { id, exerciseId } = await context.params;
    const exercise = await updateExercise(user.id, id, exerciseId, readExercise(body));
    if (!exercise) return json({ error: "Not found" }, 404);
    const kind = (await workoutKind(user.id, id)) ?? "training";
    const [workout, exerciseNames] = await Promise.all([getWorkout(user.id, id, kind), listExerciseNames(user.id, kind)]);
    return json({ exercise, workout, exerciseNames });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("invalid_")) return json({ error: "Invalid request" }, 400);
    throw error;
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string; exerciseId: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("exercise-delete", 60, 15, user.id))) {
    return json({ error: "Too many deletes. Try again later." }, 429);
  }

  const { id, exerciseId } = await context.params;
  const deleted = await deleteExercise(user.id, id, exerciseId);
  if (!deleted) return json({ error: "Not found" }, 404);
  const kind = (await workoutKind(user.id, id)) ?? "training";
  const [workout, exerciseNames] = await Promise.all([getWorkout(user.id, id, kind), listExerciseNames(user.id, kind)]);
  return json({ ok: true, workout, exerciseNames });
}
