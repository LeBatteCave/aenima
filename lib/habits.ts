import { randomUUID } from "node:crypto";
import { sql, withTransaction } from "./db";
import { HABIT_KEYS, isDateKey, isHabitChoice, isHabitKey, type HabitCheck, type HabitChoice, type HabitKey, type HabitRow } from "./habit-model";

export { HABIT_KEYS, isDateKey, isHabitKey };
export type { HabitCheck, HabitKey, HabitRow };

const ROW_MAX = 20;

type RowRecord = { id: string; habit_key: string; position: number | string };
type CheckRecord = { habit_key: string; entry_date: string };

export function parseHabitRows(value: unknown): HabitChoice[] {
  if (!Array.isArray(value) || value.length > ROW_MAX) throw new Error("invalid_habit");
  return value.map((item) => {
    if (!isHabitChoice(item)) throw new Error("invalid_habit");
    return item;
  });
}

export async function listHabitRows(userId: string): Promise<HabitRow[]> {
  const rows = await sql<RowRecord>(
    `select id, habit_key, position
     from habit_rows
     where user_id = $1
     order by position asc, created_at asc`,
    [userId],
  );
  return rows
    .filter((row) => isHabitChoice(row.habit_key))
    .map((row) => ({ id: row.id, habitKey: row.habit_key as HabitChoice, position: Number(row.position) }));
}

export async function ensureHabitRows(userId: string): Promise<HabitRow[]> {
  const flags = await sql<{ habit_board_ready: boolean }>(
    `select habit_board_ready from users where id = $1`,
    [userId],
  );
  if (flags[0]?.habit_board_ready) return listHabitRows(userId);
  await sql(`update users set habit_board_ready = true where id = $1`, [userId]);
  return listHabitRows(userId);
}

export async function replaceHabitRows(userId: string, habitKeys: HabitChoice[]): Promise<HabitRow[]> {
  await withTransaction(async (query) => {
    await query(`delete from habit_rows where user_id = $1`, [userId]);
    for (const [index, habitKey] of habitKeys.entries()) {
      await query(
        `insert into habit_rows (id, user_id, habit_key, position)
         values ($1, $2, $3, $4)`,
        [randomUUID(), userId, habitKey, index + 1],
      );
    }
    await query(`update users set habit_board_ready = true where id = $1`, [userId]);
  });
  return listHabitRows(userId);
}

export async function listHabitChecks(userId: string, from: string, to: string): Promise<HabitCheck[]> {
  const rows = await sql<CheckRecord>(
    `select habit_key, to_char(entry_date, 'YYYY-MM-DD') as entry_date
     from habit_checks
     where user_id = $1
       and entry_date >= $2::date
       and entry_date <= $3::date
     order by entry_date asc`,
    [userId, from, to],
  );
  return rows
    .filter((row) => isHabitKey(row.habit_key))
    .map((row) => ({ habitKey: row.habit_key as HabitKey, date: String(row.entry_date).slice(0, 10) }));
}

export async function setHabitCheck(
  userId: string,
  habitKey: HabitKey,
  date: string,
  checked: boolean,
): Promise<void> {
  if (checked) {
    await sql(
      `insert into habit_checks (user_id, habit_key, entry_date)
       values ($1, $2, $3::date)
       on conflict (user_id, habit_key, entry_date) do nothing`,
      [userId, habitKey, date],
    );
    return;
  }
  await sql(
    `delete from habit_checks
     where user_id = $1 and habit_key = $2 and entry_date = $3::date`,
    [userId, habitKey, date],
  );
}
