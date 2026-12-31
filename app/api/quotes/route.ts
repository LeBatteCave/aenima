import { json, requireUser } from "@/lib/guard";
import { isLang, langFromAcceptLanguage, type Lang } from "@/lib/i18n";
import { listQuotes, pickRandomQuote } from "@/lib/quotes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function requestLang(request: Request, userLang: Lang | null): Lang {
  const url = new URL(request.url);
  const query = url.searchParams.get("lang");
  if (isLang(query)) return query;
  if (userLang) return userLang;
  return langFromAcceptLanguage(request.headers.get("accept-language"));
}

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;

  const lang = requestLang(request, user.language);
  const url = new URL(request.url);
  if (url.searchParams.get("random") === "1") {
    const exclude = url.searchParams.get("exclude")?.trim() || null;
    const quote = await pickRandomQuote(lang, exclude && exclude.length <= 64 ? exclude : null);
    return json({ quote });
  }
  return json({ quotes: await listQuotes(lang) });
}
