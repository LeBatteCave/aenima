import { csrfAllowed, json, rateLimit, requireUser } from "@/lib/guard";
import { deleteQuote } from "@/lib/quotes";
import { isUuid } from "@/lib/sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!user.isOwner) return json({ error: "Forbidden" }, 403);
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("quote-delete", 40, 15, user.id))) {
    return json({ error: "Too many deletes. Try again later." }, 429);
  }

  const { id } = await context.params;
  if (!isUuid(id)) return json({ error: "Not found" }, 404);
  const deleted = await deleteQuote(id);
  if (!deleted) return json({ error: "Not found" }, 404);
  return json({ ok: true });
}
