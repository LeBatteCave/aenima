import { randomUUID } from "node:crypto";
import { sql, withTransaction } from "./db";
import { isUuid, normalizeTimeZone } from "./sessions";
import type { SessionKind } from "./session-kind";

export type ExerciseView = {
  id: string;
  name: string;
  sets: number;
  reps: number;
  weightKg: number;
};

export type WorkoutView = {
  id: string;
  name: string | null;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number | null;
  exercises: ExerciseView[];
};

export type WeeklyTraining = {
  workoutCount: number;
  totalSeconds: number;
};

type WorkoutRow = {
  id: string;
  name: string | null;
  started_at: string | Date;
  ended_at: string | Date | null;
  duration_seconds: number | string | null;
};

type ExerciseRow = {
  id: string;
  workout_id: string;
  name: string;
  sets: number | string;
  reps: number | string;
  weight_kg: number | string;
};

const NAME_MAX = 80;

function toIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function viewExercise(row: ExerciseRow): ExerciseView {
  return {
    id: row.id,
    name: row.name,
    sets: Number(row.sets),
    reps: Number(row.reps),
    weightKg: Number(row.weight_kg),
  };
}

function viewWorkout(row: WorkoutRow, exercises: ExerciseView[]): WorkoutView {
  return {
    id: row.id,
    name: row.name,
    startedAt: toIso(row.started_at),
    endedAt: row.ended_at ? toIso(row.ended_at) : null,
    durationSeconds: row.duration_seconds == null ? null : Number(row.duration_seconds),
    exercises,
  };
}

export function parseExerciseName(value: unknown): string {
  if (typeof value !== "string") throw new Error("invalid_exercise");
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > NAME_MAX) throw new Error("invalid_exercise");
  return name;
}

export function parsePositiveInt(value: unknown, max: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) throw new Error("invalid_exercise");
  return parsed;
}

export function parseExerciseWeightKg(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000) throw new Error("invalid_exercise");
  return Math.round(parsed * 1000) / 1000;
}

async function exercisesFor(userId: string, workoutIds: string[]): Promise<Map<string, ExerciseView[]>> {
  const grouped = new Map<string, ExerciseView[]>();
  if (workoutIds.length === 0) return grouped;
  const rows = await sql<ExerciseRow>(
    `select id, workout_id, name, sets, reps, weight_kg::float8 as weight_kg
     from workout_exercises
     where user_id = $1
       and workout_id = any($2::uuid[])
     order by position asc, created_at asc`,
    [userId, workoutIds],
  );
  for (const row of rows) {
    const list = grouped.get(row.workout_id) ?? [];
    list.push(viewExercise(row));
    grouped.set(row.workout_id, list);
  }
  return grouped;
}

export async function getActiveWorkout(userId: string, kind: SessionKind = "training"): Promise<WorkoutView | null> {
  const rows = await sql<WorkoutRow>(
    `select id, name, started_at, ended_at, duration_seconds
     from workouts
     where user_id = $1
       and kind = $2
       and ended_at is null
     limit 1`,
    [userId, kind],
  );
  const row = rows[0];
  if (!row) return null;
  const exercises = await exercisesFor(userId, [row.id]);
  return viewWorkout(row, exercises.get(row.id) ?? []);
}

export async function listWorkouts(userId: string, kind: SessionKind = "training"): Promise<WorkoutView[]> {
  const rows = await sql<WorkoutRow>(
    `select id, name, started_at, ended_at, duration_seconds
     from workouts
     where user_id = $1
       and kind = $2
       and ended_at is not null
     order by ended_at desc
     limit 200`,
    [userId, kind],
  );
  const exercises = await exercisesFor(
    userId,
    rows.map((row) => row.id),
  );
  return rows.map((row) => viewWorkout(row, exercises.get(row.id) ?? []));
}

export async function loadWeeklyTraining(
  userId: string,
  timeZone: string,
  kind: SessionKind = "training",
): Promise<WeeklyTraining> {
  const zone = normalizeTimeZone(timeZone);
  const rows = await sql<{ count: string | number; total: string | number | null }>(
    `select count(*)::int as count,
            coalesce(sum(duration_seconds), 0) as total
     from workouts
     where user_id = $1
       and kind = $3
       and ended_at is not null
       and (ended_at at time zone $2)::date >= date_trunc('week', (now() at time zone $2)::timestamp)::date`,
    [userId, zone, kind],
  );
  return {
    workoutCount: Number(rows[0]?.count ?? 0),
    totalSeconds: Number(rows[0]?.total ?? 0),
  };
}

export async function listExerciseNames(userId: string, kind: SessionKind = "training"): Promise<string[]> {
  const rows = await sql<{ name: string }>(
    `select workout_exercises.name
     from workout_exercises
     join workouts on workouts.id = workout_exercises.workout_id
     where workout_exercises.user_id = $1
       and workouts.kind = $2
     group by workout_exercises.name
     order by max(workout_exercises.created_at) desc
     limit 100`,
    [userId, kind],
  );
  return rows.map((row) => row.name);
}

export async function startWorkout(userId: string, kind: SessionKind = "training"): Promise<WorkoutView> {
  const existing = await getActiveWorkout(userId, kind);
  if (existing) return existing;
  const id = randomUUID();
  try {
    const rows = await sql<WorkoutRow>(
      `insert into workouts (id, user_id, started_at, kind)
       values ($1, $2, now(), $3)
       returning id, name, started_at, ended_at, duration_seconds`,
      [id, userId, kind],
    );
    return viewWorkout(rows[0], []);
  } catch {
    const active = await getActiveWorkout(userId, kind);
    if (active) return active;
    throw new Error("start_failed");
  }
}

export async function stopWorkout(userId: string, kind: SessionKind = "training"): Promise<WorkoutView | null> {
  return withTransaction(async (query) => {
    const rows = await query<WorkoutRow>(
      `update workouts
       set ended_at = now(),
           duration_seconds = greatest(1, floor(extract(epoch from (now() - started_at)))::int)
       where user_id = $1
         and kind = $2
         and ended_at is null
       returning id, name, started_at, ended_at, duration_seconds`,
      [userId, kind],
    );
    const row = rows[0];
    if (!row) return null;
    const exerciseRows = await query<ExerciseRow>(
      `select id, workout_id, name, sets, reps, weight_kg::float8 as weight_kg
       from workout_exercises
       where user_id = $1
         and workout_id = $2
       order by position asc, created_at asc`,
      [userId, row.id],
    );
    return viewWorkout(row, exerciseRows.map(viewExercise));
  });
}

async function ownedWorkout(userId: string, workoutId: string, kind?: SessionKind): Promise<WorkoutRow | null> {
  if (!isUuid(workoutId)) return null;
  const rows = await sql<WorkoutRow>(
    `select id, name, started_at, ended_at, duration_seconds
     from workouts
     where id = $1
       and user_id = $2
       and ($3::text is null or kind = $3)
     limit 1`,
    [workoutId, userId, kind ?? null],
  );
  return rows[0] ?? null;
}

export async function workoutKind(userId: string, workoutId: string): Promise<SessionKind | null> {
  if (!isUuid(workoutId)) return null;
  const rows = await sql<{ kind: string }>(
    `select kind from workouts where id = $1 and user_id = $2 limit 1`,
    [workoutId, userId],
  );
  const kind = rows[0]?.kind;
  return kind === "yoga" || kind === "training" ? kind : null;
}

export async function addExercise(
  userId: string,
  workoutId: string,
  input: { name: string; sets: number; reps: number; weightKg: number },
): Promise<ExerciseView | null> {
  const workout = await ownedWorkout(userId, workoutId);
  if (!workout) return null;
  const id = randomUUID();
  const rows = await sql<ExerciseRow>(
    `insert into workout_exercises (id, workout_id, user_id, name, sets, reps, weight_kg, position)
     values (
       $1, $2, $3, $4, $5, $6, $7,
       coalesce((select max(position) from workout_exercises where workout_id = $2), 0) + 1
     )
     returning id, workout_id, name, sets, reps, weight_kg::float8 as weight_kg`,
    [id, workoutId, userId, input.name, input.sets, input.reps, input.weightKg],
  );
  return rows[0] ? viewExercise(rows[0]) : null;
}

export async function updateExercise(
  userId: string,
  workoutId: string,
  exerciseId: string,
  input: { name: string; sets: number; reps: number; weightKg: number },
): Promise<ExerciseView | null> {
  if (!isUuid(workoutId) || !isUuid(exerciseId)) return null;
  const rows = await sql<ExerciseRow>(
    `update workout_exercises
     set name = $4,
         sets = $5,
         reps = $6,
         weight_kg = $7
     where id = $1
       and workout_id = $2
       and user_id = $3
     returning id, workout_id, name, sets, reps, weight_kg::float8 as weight_kg`,
    [exerciseId, workoutId, userId, input.name, input.sets, input.reps, input.weightKg],
  );
  return rows[0] ? viewExercise(rows[0]) : null;
}

export async function deleteExercise(userId: string, workoutId: string, exerciseId: string): Promise<boolean> {
  if (!isUuid(workoutId) || !isUuid(exerciseId)) return false;
  const rows = await sql<{ id: string }>(
    `delete from workout_exercises
     where id = $1
       and workout_id = $2
       and user_id = $3
     returning id`,
    [exerciseId, workoutId, userId],
  );
  return Boolean(rows[0]);
}

export async function deleteWorkout(userId: string, workoutId: string, kind: SessionKind = "training"): Promise<boolean> {
  if (!isUuid(workoutId)) return false;
  return withTransaction(async (query) => {
    await query(
      `delete from workout_exercises
       where workout_id = $1
         and user_id = $2
         and exists (select 1 from workouts where id = $1 and user_id = $2 and kind = $3)`,
      [workoutId, userId, kind],
    );
    const rows = await query<{ id: string }>(
      `delete from workouts
       where id = $1
         and user_id = $2
         and kind = $3
         and ended_at is not null
       returning id`,
      [workoutId, userId, kind],
    );
    return Boolean(rows[0]);
  });
}

export async function getWorkout(userId: string, workoutId: string, kind?: SessionKind): Promise<WorkoutView | null> {
  const row = await ownedWorkout(userId, workoutId, kind);
  if (!row) return null;
  const exercises = await exercisesFor(userId, [row.id]);
  return viewWorkout(row, exercises.get(row.id) ?? []);
}
