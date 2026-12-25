import {
  SESSION_COOKIE,
  clearSessionCookieHeader,
  readCookie,
  revokeSessionToken,
} from "@/lib/auth";
import { csrfAllowed, json, requireUser } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);

  const token = readCookie(request.headers.get("cookie"), SESSION_COOKIE);
  await revokeSessionToken(token);
  const response = json({ ok: true });
  response.headers.append("set-cookie", clearSessionCookieHeader(request));
  return response;
}
