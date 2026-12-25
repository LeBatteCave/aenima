import { csrfAllowed, json, rateLimit, readJson, requireUser } from "@/lib/guard";
import { addQuote, listQuotes, parseQuoteAuthor, parseQuoteText, pickRandomQuote } from "@/lib/quotes";
import { ensureAppReady } from "@/lib/users";
import { isUuid } from "@/lib/sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  await ensureAppReady();

  const url = new URL(request.url);
  if (url.searchParams.get("random") === "1") {
    const exclude = url.searchParams.get("exclude");
    const quote = await pickRandomQuote(exclude && isUuid(exclude) ? exclude : null);
    return json({ quote });
  }
  return json({ quotes: await listQuotes() });
}

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!user.isOwner) return json({ error: "Forbidden" }, 403);
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("quote-add", 40, 15, user.id))) {
    return json({ error: "Too many quotes. Try again later." }, 429);
  }

  let body: unknown;
  try {
    body = await readJson(request);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  try {
    const quote = await addQuote(parseQuoteText(record.text), parseQuoteAuthor(record.author));
    return json({ quote }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("invalid_")) return json({ error: "Invalid quote" }, 400);
    throw error;
  }
}
