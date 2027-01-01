import {
  isContactKind,
  listContactMessages,
  parseContactBody,
  parseContactStars,
  saveContactMessage,
} from "@/lib/contact";
import { csrfAllowed, json, rateLimit, readJson, requireUser } from "@/lib/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isOwnerAccount(user: { isOwner: boolean; username: string }): boolean {
  return user.isOwner && user.username === "Le Batte Cave";
}

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!isOwnerAccount(user)) return json({ error: "Forbidden" }, 403);
  const messages = await listContactMessages();
  return json({ messages });
}

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("contact-save", 20, 15, user.id))) {
    return json({ error: "Too many saves. Try again later." }, 429);
  }

  let body: unknown;
  try {
    body = await readJson(request);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "Invalid request" }, 400);
  const record = body as Record<string, unknown>;
  if (!isContactKind(record.kind)) return json({ error: "Invalid request" }, 400);
  const text = parseContactBody(record.body);
  const stars = parseContactStars(record.kind, record.stars);
  if (!text || stars === undefined) return json({ error: "Invalid request" }, 400);

  await saveContactMessage(user.id, user.username, record.kind, stars, text);
  return json({ ok: true });
}
