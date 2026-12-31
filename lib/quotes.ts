import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Lang } from "./i18n";

export type QuoteView = {
  id: string;
  text: string;
  author: string | null;
};

type QuoteFileEntry = {
  text?: unknown;
  text_fr?: unknown;
  author?: unknown;
};

function quoteId(text: string, author: string | null): string {
  return createHash("sha256").update(`${text}\n${author ?? ""}`).digest("hex").slice(0, 16);
}

function viewQuote(entry: QuoteFileEntry, lang: Lang): QuoteView | null {
  if (typeof entry.text !== "string") return null;
  const english = entry.text.trim();
  if (!english) return null;
  const french = typeof entry.text_fr === "string" ? entry.text_fr.trim() : "";
  const text = lang === "fr" && french ? french : english;
  const author = typeof entry.author === "string" && entry.author.trim() ? entry.author.trim() : null;
  return { id: quoteId(english, author), text, author };
}

export async function listQuotes(lang: Lang = "en"): Promise<QuoteView[]> {
  try {
    const raw = await readFile(path.join(process.cwd(), "data", "quotes.json"), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => (entry && typeof entry === "object" ? viewQuote(entry as QuoteFileEntry, lang) : null))
      .filter((quote): quote is QuoteView => quote !== null);
  } catch {
    return [];
  }
}

export async function pickRandomQuote(lang: Lang = "en", excludeId?: string | null): Promise<QuoteView | null> {
  const quotes = await listQuotes(lang);
  if (quotes.length === 0) return null;
  const pool = excludeId && quotes.length > 1 ? quotes.filter((quote) => quote.id !== excludeId) : quotes;
  const choice = pool[Math.floor(Math.random() * pool.length)] ?? quotes[0];
  return choice;
}
