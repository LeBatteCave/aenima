import { csrfAllowed, json, rateLimit, requireUser } from "@/lib/guard";
import { withTransaction } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("history-clear", 8, 15, user.id))) {
    return json({ error: "Too many saves. Try again later." }, 429);
  }

  await withTransaction(async (query) => {
    await query(`delete from workout_exercises where user_id = $1`, [user.id]);
    await query(`delete from workouts where user_id = $1`, [user.id]);
    await query(`delete from meditation_sessions where user_id = $1`, [user.id]);
    await query(`delete from weight_entries where user_id = $1`, [user.id]);
    await query(`delete from habit_checks where user_id = $1`, [user.id]);
  });
  return json({ ok: true });
}
