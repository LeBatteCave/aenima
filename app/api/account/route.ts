import { SESSION_COOKIE, readCookie, revokeOtherSessions } from "@/lib/auth";
import { csrfAllowed, json, readJson, requireUser } from "@/lib/guard";
import { changePassword, getInviteCode } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const inviteCode = user.isOwner ? await getInviteCode() : null;
  return json({ user, inviteCode });
}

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
  const currentPassword = typeof record.currentPassword === "string" ? record.currentPassword : "";
  const newPassword = typeof record.newPassword === "string" ? record.newPassword : "";
  const error = await changePassword(user.id, currentPassword, newPassword);
  if (error) return json({ error }, 400);
  const token = readCookie(request.headers.get("cookie"), SESSION_COOKIE);
  await revokeOtherSessions(user.id, token);
  return json({ ok: true });
}
