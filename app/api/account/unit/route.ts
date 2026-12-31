import { csrfAllowed, json, readJson, requireUser } from "@/lib/guard";
import { isWeightUnit } from "@/lib/units";
import { setUserWeightUnit } from "@/lib/users";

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
  if (!isWeightUnit(record.unit)) return json({ error: "Invalid request" }, 400);
  await setUserWeightUnit(user.id, record.unit);
  return json({ ok: true, unit: record.unit });
}
