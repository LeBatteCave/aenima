import { csrfAllowed, json, readJson, requireUser } from "@/lib/guard";
import { loadIntervalPrefs, parseIntervalBlocks, saveIntervalPrefs } from "@/lib/intervals";
import { sessionKind } from "@/lib/session-kind";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);

  let body: unknown;
  try {
    body = await readJson(request, 16384);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};

  try {
    const lastWorkoutId =
      record.lastWorkoutId === undefined
        ? undefined
        : record.lastWorkoutId === null
          ? null
          : String(record.lastWorkoutId);
    let lastSettings: { name: string; blocks: ReturnType<typeof parseIntervalBlocks> } | null | undefined;
    if (record.lastSettings === null) lastSettings = null;
    else if (record.lastSettings && typeof record.lastSettings === "object") {
      const settings = record.lastSettings as Record<string, unknown>;
      lastSettings = {
        name: typeof settings.name === "string" ? settings.name : "",
        blocks: parseIntervalBlocks(settings.blocks),
      };
    }
    const kind = sessionKind(new URL(request.url).searchParams.get("kind"));
    await saveIntervalPrefs(user.id, { lastWorkoutId, lastSettings }, kind);
    return json({ prefs: await loadIntervalPrefs(user.id, kind) });
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
}
