import { csrfAllowed, json, readJson, requireUser } from "@/lib/guard";
import { isTimedSeconds } from "@/lib/duration";
import { setUserTimedSeconds } from "@/lib/users";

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
  const seconds = typeof record.seconds === "number" ? record.seconds : Number(record.seconds);
  if (!isTimedSeconds(seconds)) return json({ error: "Invalid request" }, 400);
  await setUserTimedSeconds(user.id, seconds);
  return json({ ok: true, seconds });
}
