import { randomUUID } from "node:crypto";
import { sql } from "./db";

export type ContactKind = "suggestion" | "review";

export type ContactMessage = {
  id: string;
  username: string;
  kind: ContactKind;
  stars: number | null;
  body: string;
  createdAt: string;
};

type ContactRow = {
  id: string;
  username: string;
  kind: string;
  stars: number | string | null;
  body: string;
  created_at: string | Date;
};

const BODY_MAX = 2000;

export function isContactKind(value: unknown): value is ContactKind {
  return value === "suggestion" || value === "review";
}

export function parseContactBody(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const body = value.trim();
  if (body.length < 1 || body.length > BODY_MAX) return null;
  return body;
}

export function parseContactStars(kind: ContactKind, value: unknown): number | null | undefined {
  if (kind === "suggestion") return value == null ? null : undefined;
  const stars = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return undefined;
  return stars;
}

function viewMessage(row: ContactRow): ContactMessage {
  const created = row.created_at instanceof Date ? row.created_at.toISOString() : new Date(row.created_at).toISOString();
  return {
    id: row.id,
    username: row.username,
    kind: row.kind === "review" ? "review" : "suggestion",
    stars: row.stars == null ? null : Number(row.stars),
    body: row.body,
    createdAt: created,
  };
}

export async function saveContactMessage(
  userId: string,
  username: string,
  kind: ContactKind,
  stars: number | null,
  body: string,
): Promise<void> {
  await sql(
    `insert into contact_messages (id, user_id, username, kind, stars, body)
     values ($1, $2, $3, $4, $5, $6)`,
    [randomUUID(), userId, username, kind, stars, body],
  );
}

export async function listContactMessages(): Promise<ContactMessage[]> {
  const rows = await sql<ContactRow>(
    `select id, username, kind, stars, body, created_at
     from contact_messages
     order by created_at desc, id desc`,
  );
  return rows.map(viewMessage);
}
