import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

export type QuoteView = {
  id: string;
  text: string;
  author: string | null;
};

type QuoteFileEntry = {
  text?: unknown;
  author?: unknown;
};

function quoteId(text: string, author: string | null): string {
  return createHash("sha256").update(`${text}\n${author ?? ""}`).digest("hex").slice(0, 16);
}

function viewQuote(entry: QuoteFileEntry): QuoteView | null {
  if (typeof entry.text !== "string") return null;
  const text = entry.text.trim();
  if (!text) return null;
  const author = typeof entry.author === "string" && entry.author.trim() ? entry.author.trim() : null;
  return { id: quoteId(text, author), text, author };
}

export async function listQuotes(): Promise<QuoteView[]> {
  try {
    const raw = await readFile(path.join(process.cwd(), "data", "quotes.json"), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => (entry && typeof entry === "object" ? viewQuote(entry as QuoteFileEntry) : null))
      .filter((quote): quote is QuoteView => quote !== null);
  } catch {
    return [];
  }
}

export async function pickRandomQuote(excludeId?: string | null): Promise<QuoteView | null> {
  const quotes = await listQuotes();
  if (quotes.length === 0) return null;
  const pool = excludeId && quotes.length > 1 ? quotes.filter((quote) => quote.id !== excludeId) : quotes;
  const choice = pool[Math.floor(Math.random() * pool.length)] ?? quotes[0];
  return choice;
}
