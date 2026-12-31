import { csrfAllowed, json, rateLimit, requireUser } from "@/lib/guard";
import { deleteWeight, listWeights } from "@/lib/weights";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("weight-delete", 40, 15, user.id))) {
    return json({ error: "Too many deletes. Try again later." }, 429);
  }

  const { id } = await context.params;
  const deleted = await deleteWeight(user.id, id);
  if (!deleted) return json({ error: "Not found" }, 404);
  const entries = await listWeights(user.id);
  return json({ ok: true, entries });
}
