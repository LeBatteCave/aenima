import { randomUUID } from "node:crypto";
import { sql } from "./db";
import { isUuid, normalizeTimeZone } from "./sessions";

export type WeightEntryView = {
  id: string;
  date: string;
  weightKg: number;
};

type WeightRow = {
  id: string;
  entry_date: string;
  weight_kg: number | string;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseEntryDate(value: unknown): string {
  if (typeof value !== "string" || !DATE.test(value)) throw new Error("invalid_weight");
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error("invalid_weight");
  }
  return value;
}

export function parseBodyWeightKg(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 500) throw new Error("invalid_weight");
  return Math.round(parsed * 1000) / 1000;
}

export async function todayInZone(timeZone: string): Promise<string> {
  const zone = normalizeTimeZone(timeZone);
  const rows = await sql<{ today: string }>(`select to_char((now() at time zone $1)::date, 'YYYY-MM-DD') as today`, [zone]);
  return rows[0]?.today ?? new Date().toISOString().slice(0, 10);
}

function viewEntry(row: WeightRow): WeightEntryView {
  return {
    id: row.id,
    date: String(row.entry_date).slice(0, 10),
    weightKg: Number(row.weight_kg),
  };
}

export async function listWeights(userId: string): Promise<WeightEntryView[]> {
  const rows = await sql<WeightRow>(
    `select id, to_char(entry_date, 'YYYY-MM-DD') as entry_date, weight_kg::float8 as weight_kg
     from weight_entries
     where user_id = $1
     order by entry_date desc
     limit 500`,
    [userId],
  );
  return rows.map(viewEntry);
}

export async function upsertWeight(userId: string, date: string, weightKg: number): Promise<WeightEntryView> {
  const rows = await sql<WeightRow>(
    `insert into weight_entries (id, user_id, entry_date, weight_kg)
     values ($1, $2, $3::date, $4)
     on conflict (user_id, entry_date)
     do update set weight_kg = excluded.weight_kg, updated_at = now()
     returning id, to_char(entry_date, 'YYYY-MM-DD') as entry_date, weight_kg::float8 as weight_kg`,
    [randomUUID(), userId, date, weightKg],
  );
  return viewEntry(rows[0]);
}

export async function deleteWeight(userId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const rows = await sql<{ id: string }>(
    `delete from weight_entries
     where id = $1
       and user_id = $2
     returning id`,
    [id, userId],
  );
  return Boolean(rows[0]);
}
