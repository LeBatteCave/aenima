import { issueSession, sessionCookieHeader } from "@/lib/auth";
import {
  authLocked,
  clearAccountFailures,
  csrfAllowed,
  json,
  readJson,
  recordAuthFailure,
} from "@/lib/guard";
import { usernameLookupKey } from "@/lib/password";
import { isLang } from "@/lib/i18n";
import { authenticateUser, ensureAppReady, setUserLanguage } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);

  let body: unknown;
  try {
    body = await readJson(request);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }

  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const username = typeof record.username === "string" ? record.username : "";
  const password = typeof record.password === "string" ? record.password : "";
  const accountKey = `signin:user:${usernameLookupKey(username).slice(0, 64) || "unknown"}`;
  const keys = [accountKey, "signin:global"];

  if (await authLocked(keys)) {
    return json({ error: "Too many attempts. Try again later." }, 429);
  }

  if (!username || !password || username.length > 64 || password.length > 256) {
    await recordAuthFailure([
      { key: accountKey, account: true },
      { key: "signin:global", account: false },
    ]);
    return json({ error: "Incorrect username or password" }, 401);
  }

  await ensureAppReady();
  const user = await authenticateUser(username, password);
  if (!user) {
    await recordAuthFailure([
      { key: accountKey, account: true },
      { key: "signin:global", account: false },
    ]);
    if (await authLocked(keys)) {
      return json({ error: "Too many attempts. Try again later." }, 429);
    }
    return json({ error: "Incorrect username or password" }, 401);
  }

  await clearAccountFailures(accountKey);
  if (!user.language && isLang(record.language)) {
    await setUserLanguage(user.id, record.language);
    user.language = record.language;
  }
  const value = await issueSession(user.id);
  const response = json({ ok: true, user });
  response.headers.append("set-cookie", sessionCookieHeader(value, request));
  return response;
}
