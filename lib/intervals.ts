import { randomUUID } from "node:crypto";
import { sql, withTransaction, type QueryFn } from "./db";
import { isUuid } from "./sessions";
import type { SessionKind } from "./session-kind";
import type { IntervalBlock, IntervalWorkout } from "./interval-model";

export type { IntervalBlock, IntervalWorkout };

export type IntervalPrefs = {
  lastWorkoutId: string | null;
  lastSettings: { name: string; blocks: IntervalBlock[] } | null;
};

type WorkoutRow = { id: string; name: string };
type BlockRow = {
  workout_id: string;
  name: string | null;
  effort_seconds: number | string;
  pause_seconds: number | string;
  repetitions: number | string;
};

const NAME_MAX = 80;
const BLOCK_MAX = 20;

function cleanName(value: unknown, required: boolean): string {
  if (typeof value !== "string") throw new Error("invalid_interval");
  const name = value.trim().replace(/\s+/g, " ");
  if (required && (name.length < 1 || name.length > NAME_MAX)) throw new Error("invalid_interval");
  if (!required && name.length > NAME_MAX) throw new Error("invalid_interval");
  return name;
}

function cleanInt(value: unknown, min: number, max: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) throw new Error("invalid_interval");
  return parsed;
}

export function parseIntervalBlocks(value: unknown): IntervalBlock[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > BLOCK_MAX) throw new Error("invalid_interval");
  return value.map((item) => {
    const record = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    return {
      name: cleanName(record.name ?? "", false),
      effortSeconds: cleanInt(record.effortSeconds, 1, 3599),
      pauseSeconds: cleanInt(record.pauseSeconds, 0, 3599),
      repetitions: cleanInt(record.repetitions, 1, 99),
    };
  });
}

export function parseIntervalWorkoutInput(value: unknown): { name: string; blocks: IntervalBlock[] } {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    name: cleanName(record.name, true),
    blocks: parseIntervalBlocks(record.blocks),
  };
}

function viewBlock(row: BlockRow): IntervalBlock {
  return {
    name: row.name ?? "",
    effortSeconds: Number(row.effort_seconds),
    pauseSeconds: Number(row.pause_seconds),
    repetitions: Number(row.repetitions),
  };
}

async function blocksFor(userId: string, workoutIds: string[]): Promise<Map<string, IntervalBlock[]>> {
  const grouped = new Map<string, IntervalBlock[]>();
  if (workoutIds.length === 0) return grouped;
  const rows = await sql<BlockRow>(
    `select workout_id, name, effort_seconds, pause_seconds, repetitions
     from interval_blocks
     where user_id = $1
       and workout_id = any($2::uuid[])
     order by position asc, created_at asc`,
    [userId, workoutIds],
  );
  for (const row of rows) {
    const list = grouped.get(row.workout_id) ?? [];
    list.push(viewBlock(row));
    grouped.set(row.workout_id, list);
  }
  return grouped;
}

export async function listIntervalWorkouts(userId: string, kind: SessionKind = "training"): Promise<IntervalWorkout[]> {
  const rows = await sql<WorkoutRow>(
    `select id, name
     from interval_workouts
     where user_id = $1
       and kind = $2
     order by updated_at desc, created_at desc
     limit 100`,
    [userId, kind],
  );
  const blocks = await blocksFor(
    userId,
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({ id: row.id, name: row.name, blocks: blocks.get(row.id) ?? [] }));
}

export async function getIntervalWorkout(
  userId: string,
  workoutId: string,
  kind: SessionKind = "training",
): Promise<IntervalWorkout | null> {
  if (!isUuid(workoutId)) return null;
  const rows = await sql<WorkoutRow>(
    `select id, name from interval_workouts where id = $1 and user_id = $2 and kind = $3 limit 1`,
    [workoutId, userId, kind],
  );
  const row = rows[0];
  if (!row) return null;
  const blocks = await blocksFor(userId, [row.id]);
  return { id: row.id, name: row.name, blocks: blocks.get(row.id) ?? [] };
}

async function replaceBlocks(
  query: QueryFn,
  userId: string,
  workoutId: string,
  blocks: IntervalBlock[],
): Promise<void> {
  await query(`delete from interval_blocks where workout_id = $1 and user_id = $2`, [workoutId, userId]);
  for (const [index, block] of blocks.entries()) {
    await query(
      `insert into interval_blocks (id, workout_id, user_id, name, effort_seconds, pause_seconds, repetitions, position)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        randomUUID(),
        workoutId,
        userId,
        block.name || null,
        block.effortSeconds,
        block.pauseSeconds,
        block.repetitions,
        index + 1,
      ],
    );
  }
}

export async function createIntervalWorkout(
  userId: string,
  input: { name: string; blocks: IntervalBlock[] },
  kind: SessionKind = "training",
): Promise<IntervalWorkout> {
  const id = randomUUID();
  await withTransaction(async (query) => {
    await query(`insert into interval_workouts (id, user_id, name, kind) values ($1, $2, $3, $4)`, [
      id,
      userId,
      input.name,
      kind,
    ]);
    await replaceBlocks(query, userId, id, input.blocks);
  });
  return { id, name: input.name, blocks: input.blocks };
}

export async function updateIntervalWorkout(
  userId: string,
  workoutId: string,
  input: { name: string; blocks: IntervalBlock[] },
  kind: SessionKind = "training",
): Promise<IntervalWorkout | null> {
  if (!isUuid(workoutId)) return null;
  const updated = await withTransaction(async (query) => {
    const rows = await query<{ id: string }>(
      `update interval_workouts
       set name = $3, updated_at = now()
       where id = $1 and user_id = $2 and kind = $4
       returning id`,
      [workoutId, userId, input.name, kind],
    );
    if (!rows[0]) return false;
    await replaceBlocks(query, userId, workoutId, input.blocks);
    return true;
  });
  if (!updated) return null;
  return { id: workoutId, name: input.name, blocks: input.blocks };
}

export async function deleteIntervalWorkout(
  userId: string,
  workoutId: string,
  kind: SessionKind = "training",
): Promise<boolean> {
  if (!isUuid(workoutId)) return false;
  return withTransaction(async (query) => {
    const owned = await query<{ id: string }>(
      `select id from interval_workouts where id = $1 and user_id = $2 and kind = $3`,
      [workoutId, userId, kind],
    );
    if (!owned[0]) return false;
    await query(`delete from interval_blocks where workout_id = $1 and user_id = $2`, [workoutId, userId]);
    const rows = await query<{ id: string }>(
      `delete from interval_workouts where id = $1 and user_id = $2 and kind = $3 returning id`,
      [workoutId, userId, kind],
    );
    if (!rows[0]) return false;
    if (kind === "yoga") {
      await query(
        `update users
         set last_yoga_interval_workout_id = null
         where id = $1 and last_yoga_interval_workout_id = $2`,
        [userId, workoutId],
      );
    } else {
      await query(
        `update users
         set last_interval_workout_id = null
         where id = $1 and last_interval_workout_id = $2`,
        [userId, workoutId],
      );
    }
    return true;
  });
}

export async function loadIntervalPrefs(userId: string, kind: SessionKind = "training"): Promise<IntervalPrefs> {
  const rows = await sql<{ last_interval_workout_id: string | null; last_interval_settings: unknown }>(
    kind === "yoga"
      ? `select last_yoga_interval_workout_id as last_interval_workout_id, last_yoga_interval_settings as last_interval_settings from users where id = $1`
      : `select last_interval_workout_id, last_interval_settings from users where id = $1`,
    [userId],
  );
  const row = rows[0];
  let lastSettings: IntervalPrefs["lastSettings"] = null;
  const raw = row?.last_interval_settings;
  if (raw && typeof raw === "object") {
    try {
      const record = raw as Record<string, unknown>;
      lastSettings = {
        name: typeof record.name === "string" ? record.name : "",
        blocks: parseIntervalBlocks(record.blocks),
      };
    } catch {
      lastSettings = null;
    }
  }
  return {
    lastWorkoutId: row?.last_interval_workout_id ?? null,
    lastSettings,
  };
}

export async function saveIntervalPrefs(
  userId: string,
  input: { lastWorkoutId?: string | null; lastSettings?: { name: string; blocks: IntervalBlock[] } | null },
  kind: SessionKind = "training",
): Promise<void> {
  if (input.lastWorkoutId !== undefined) {
    const id = input.lastWorkoutId && isUuid(input.lastWorkoutId) ? input.lastWorkoutId : null;
    if (id) {
      const owned = await getIntervalWorkout(userId, id, kind);
      if (!owned) throw new Error("invalid_interval");
    }
    await sql(
      kind === "yoga"
        ? `update users set last_yoga_interval_workout_id = $2 where id = $1`
        : `update users set last_interval_workout_id = $2 where id = $1`,
      [userId, id],
    );
  }
  if (input.lastSettings !== undefined) {
    const settings = input.lastSettings
      ? { name: cleanName(input.lastSettings.name ?? "", false), blocks: parseIntervalBlocks(input.lastSettings.blocks) }
      : null;
    await sql(
      kind === "yoga"
        ? `update users set last_yoga_interval_settings = $2::jsonb where id = $1`
        : `update users set last_interval_settings = $2::jsonb where id = $1`,
      [userId, settings ? JSON.stringify(settings) : null],
    );
  }
}

export async function saveIntervalSession(
  userId: string,
  input: { name: string; durationSeconds: number },
  kind: SessionKind = "training",
): Promise<{ id: string; name: string; durationSeconds: number; endedAt: string }> {
  const name = cleanName(input.name, true);
  const duration = cleanInt(input.durationSeconds, 1, 24 * 60 * 60);
  const id = randomUUID();
  const rows = await sql<{ id: string; ended_at: string | Date }>(
    `insert into workouts (id, user_id, name, started_at, ended_at, duration_seconds, kind)
     values ($1, $2, $3, now() - ($4::int * interval '1 second'), now(), $4, $5)
     returning id, ended_at`,
    [id, userId, name, duration, kind],
  );
  const ended = rows[0]?.ended_at;
  return {
    id,
    name,
    durationSeconds: duration,
    endedAt: ended instanceof Date ? ended.toISOString() : new Date(ended ?? Date.now()).toISOString(),
  };
}
