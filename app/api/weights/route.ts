import { csrfAllowed, json, rateLimit, readJson, requireUser } from "@/lib/guard";
import { normalizeTimeZone } from "@/lib/sessions";
import { isWeightUnit, unitToKg } from "@/lib/units";
import { listWeights, parseBodyWeightKg, parseEntryDate, todayInZone, upsertWeight } from "@/lib/weights";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const entries = await listWeights(user.id);
  return json({ entries });
}

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("weight-save", 60, 15, user.id))) {
    return json({ error: "Too many saves. Try again later." }, 429);
  }

  let body: unknown;
  try {
    body = await readJson(request);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }

  try {
    if (!body || typeof body !== "object") return json({ error: "Invalid request" }, 400);
    const record = body as Record<string, unknown>;
    const date = parseEntryDate(record.date);
    const unit = isWeightUnit(record.unit) ? record.unit : null;
    if (!unit) return json({ error: "Invalid request" }, 400);
    const entered = typeof record.weight === "number" ? record.weight : Number(String(record.weight ?? "").replace(",", "."));
    const weightKg = parseBodyWeightKg(unitToKg(entered, unit));
    const timeZone = normalizeTimeZone(typeof record.timeZone === "string" ? record.timeZone : null);
    const today = await todayInZone(timeZone);
    if (date > today) return json({ error: "Invalid request" }, 400);
    const entry = await upsertWeight(user.id, date, weightKg);
    const entries = await listWeights(user.id);
    return json({ entry, entries });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("invalid_")) return json({ error: "Invalid request" }, 400);
    throw error;
  }
}
