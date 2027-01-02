import { csrfAllowed, json, rateLimit, readJson, requireUser } from "@/lib/guard";
import {
  createIntervalWorkout,
  listIntervalWorkouts,
  loadIntervalPrefs,
  parseIntervalWorkoutInput,
} from "@/lib/intervals";
import { sessionKind } from "@/lib/session-kind";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const kind = sessionKind(new URL(request.url).searchParams.get("kind"));
  const [workouts, prefs] = await Promise.all([listIntervalWorkouts(user.id, kind), loadIntervalPrefs(user.id, kind)]);
  return json({ workouts, prefs });
}

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  if (!csrfAllowed(request)) return json({ error: "Forbidden" }, 403);
  if (!(await rateLimit("interval-save", 40, 15, user.id))) {
    return json({ error: "Too many saves. Try again later." }, 429);
  }

  let body: unknown;
  try {
    body = await readJson(request, 16384);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }

  try {
    const kind = sessionKind(new URL(request.url).searchParams.get("kind"));
    const workout = await createIntervalWorkout(user.id, parseIntervalWorkoutInput(body), kind);
    const workouts = await listIntervalWorkouts(user.id, kind);
    return json({ workout, workouts }, 201);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
}
