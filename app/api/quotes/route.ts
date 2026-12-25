import { json, requireUser } from "@/lib/guard";
import { listQuotes, pickRandomQuote } from "@/lib/quotes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;

  const url = new URL(request.url);
  if (url.searchParams.get("random") === "1") {
    const exclude = url.searchParams.get("exclude")?.trim() || null;
    const quote = await pickRandomQuote(exclude && exclude.length <= 64 ? exclude : null);
    return json({ quote });
  }
  return json({ quotes: await listQuotes() });
}
