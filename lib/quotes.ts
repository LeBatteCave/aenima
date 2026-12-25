import { randomUUID } from "node:crypto";
import { sql } from "./db";

export type QuoteView = {
  id: string;
  text: string;
  author: string | null;
};

type QuoteRow = {
  id: string;
  text: string;
  author: string | null;
};

function viewQuote(row: QuoteRow): QuoteView {
  return { id: row.id, text: row.text, author: row.author };
}

export async function listQuotes(): Promise<QuoteView[]> {
  const rows = await sql<QuoteRow>(`select id, text, author from quotes order by created_at asc, text asc`);
  return rows.map(viewQuote);
}

export async function pickRandomQuote(excludeId?: string | null): Promise<QuoteView | null> {
  const quotes = await listQuotes();
  if (quotes.length === 0) return null;
  const pool = excludeId && quotes.length > 1 ? quotes.filter((quote) => quote.id !== excludeId) : quotes;
  const choice = pool[Math.floor(Math.random() * pool.length)] ?? quotes[0];
  return choice;
}

export function parseQuoteText(value: unknown): string {
  if (typeof value !== "string") throw new Error("invalid_quote");
  const text = value.trim();
  if (text.length < 1 || text.length > 500) throw new Error("invalid_quote");
  return text;
}

export function parseQuoteAuthor(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== "string") throw new Error("invalid_author");
  const author = value.trim();
  if (author.length === 0) return null;
  if (author.length > 120) throw new Error("invalid_author");
  return author;
}

export async function addQuote(text: string, author: string | null): Promise<QuoteView> {
  const id = randomUUID();
  const rows = await sql<QuoteRow>(
    `insert into quotes (id, text, author) values ($1, $2, $3) returning id, text, author`,
    [id, text, author],
  );
  return viewQuote(rows[0]);
}

export async function deleteQuote(id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(`delete from quotes where id = $1 returning id`, [id]);
  return Boolean(rows[0]);
}
