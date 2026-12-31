import { csrfAllowed, json, readJson, requireUser } from "@/lib/guard";
import { isLang } from "@/lib/i18n";
import { setUserLanguage } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);

  let body: unknown;
  try {
    body = await readJson(request);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if (!isLang(record.language)) return json({ error: "Invalid request" }, 400);
  await setUserLanguage(user.id, record.language);
  return json({ ok: true, language: record.language });
}
