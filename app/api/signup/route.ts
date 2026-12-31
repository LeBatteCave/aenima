import { issueSession, sessionCookieHeader } from "@/lib/auth";
import { authLocked, csrfAllowed, json, readJson, recordAuthFailure } from "@/lib/guard";
import { isLang } from "@/lib/i18n";
import { createInvitedUser, setUserLanguage } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (await authLocked(["invite:global"])) {
    return json({ error: "Too many attempts. Try again later." }, 429);
  }

  let body: unknown;
  try {
    body = await readJson(request);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }

  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const inviteCode = typeof record.inviteCode === "string" ? record.inviteCode : "";
  const username = typeof record.username === "string" ? record.username : "";
  const password = typeof record.password === "string" ? record.password : "";
  const displayName = typeof record.displayName === "string" ? record.displayName : "";

  const result = await createInvitedUser({ inviteCode, username, password, displayName });
  if (!result.user) {
    if (result.invalidInvite) {
      await recordAuthFailure([{ key: "invite:global", account: false }]);
      if (await authLocked(["invite:global"])) {
        return json({ error: "Too many attempts. Try again later." }, 429);
      }
    }
    return json({ error: result.error || "Could not create account" }, result.status);
  }

  if (isLang(record.language)) {
    await setUserLanguage(result.user.id, record.language);
    result.user.language = record.language;
  }
  const value = await issueSession(result.user.id);
  const response = json({ ok: true, user: result.user }, 201);
  response.headers.append("set-cookie", sessionCookieHeader(value, request));
  return response;
}
