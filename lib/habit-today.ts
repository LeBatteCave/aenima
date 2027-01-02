import type { HabitKey } from "@/lib/habit-model";

function timeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export async function checkHabitToday(habitKey: HabitKey): Promise<void> {
  const tz = timeZone();
  const response = await fetch(`/api/habits?tz=${encodeURIComponent(tz)}`, { cache: "no-store" });
  if (!response.ok) return;
  const data = (await response.json()) as { today?: string; rows?: Array<{ habitKey?: string }> };
  if (!data.today || !data.rows?.some((row) => row.habitKey === habitKey)) return;
  await fetch("/api/habits", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ habitKey, date: data.today, checked: true, timeZone: tz }),
  });
}
