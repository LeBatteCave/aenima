import { sql } from "@/lib/db";
import { csrfAllowed, json, rateLimit, requireUser } from "@/lib/guard";
import { isUuid, loadCommunity, loadStats, normalizeTimeZone } from "@/lib/sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("delete", 40, 15, user.id))) {
    return json({ error: "Too many deletes. Try again later." }, 429);
  }

  const { id } = await context.params;
  if (!isUuid(id)) return json({ error: "Not found" }, 404);

  const deleted = await sql<{ id: string }>(
    "delete from meditation_sessions where id = $1 and user_id = $2 returning id",
    [id, user.id],
  );
  if (!deleted[0]) return json({ error: "Not found" }, 404);

  const url = new URL(request.url);
  const timeZone = normalizeTimeZone(url.searchParams.get("tz"));
  const [stats, community] = await Promise.all([loadStats(user.id, timeZone), loadCommunity()]);
  return json({ ok: true, stats, community });
}
