import { csrfAllowed, json, requireUser } from "@/lib/guard";
import { regenerateInviteCode } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!user.isOwner) return json({ error: "Forbidden" }, 403);
  const inviteCode = await regenerateInviteCode();
  return json({ inviteCode });
}
