"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RangeTabs, SectionTabs } from "@/components/HistoryTabs";
import {
  HABIT_KEYS,
  datesInRange,
  localDateKey,
  rangeBounds,
  weekDates,
  type HabitCheck,
  type HabitKey,
  type HabitRow,
  type HistoryRange,
} from "@/lib/habit-model";
import { localeFor, messages, type Lang } from "@/lib/i18n";
import { formatWeight, kgToUnit, parseWeightInput, roundWeight, type WeightUnit } from "@/lib/units";

type WeightEntry = { id: string; date: string; weightKg: number };

function timeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function habitLabel(key: HabitKey, lang: Lang): string {
  return messages(lang).habitNames[key];
}

function weekdayLabel(date: string, lang: Lang): string {
  return parseWeekday(date).toLocaleDateString(localeFor(lang), { weekday: "short" });
}

function parseWeekday(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function HabitPanel({
  lang,
  unit,
  onStatus,
}: {
  lang: Lang;
  unit: WeightUnit;
  onStatus: (message: string) => void;
}) {
  const t = messages(lang);
  const [history, setHistory] = useState(false);
  const [range, setRange] = useState<HistoryRange>("week");
  const [today, setToday] = useState(localDateKey());
  const [rows, setRows] = useState<HabitRow[]>([]);
  const [checks, setChecks] = useState<HabitCheck[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState(false);
  const [ready, setReady] = useState(false);

  const week = useMemo(() => weekDates(today), [today]);
  const bounds = useMemo(() => (history ? rangeBounds(range, today) : { from: week[0], to: week[6] }), [history, range, today, week]);

  const refresh = useCallback(async () => {
    const params = new URLSearchParams({ tz: timeZone(), from: bounds.from, to: bounds.to });
    const response = await fetch(`/api/habits?${params}`, { cache: "no-store" });
    if (response.status === 401) {
      window.location.reload();
      return;
    }
    if (!response.ok) throw new Error("load");
    const data = (await response.json()) as {
      today: string;
      rows: HabitRow[];
      checks: HabitCheck[];
      weights: WeightEntry[];
    };
    setToday(data.today || localDateKey());
    setRows(data.rows);
    setChecks(data.checks);
    setWeights(data.weights);
    setLoadError(false);
    setReady(true);
  }, [bounds.from, bounds.to]);

  useEffect(() => {
    refresh().catch(() => {
      setLoadError(true);
      setReady(true);
    });
  }, [refresh]);

  const checked = useMemo(() => {
    const set = new Set(checks.map((check) => `${check.habitKey}:${check.date}`));
    return set;
  }, [checks]);

  const weightByDate = useMemo(() => {
    const map = new Map(weights.map((entry) => [entry.date, entry]));
    return map;
  }, [weights]);

  async function saveRows(next: HabitKey[]) {
    const response = await fetch("/api/habits", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ rows: next }),
    });
    if (response.status === 401) {
      window.location.reload();
      return;
    }
    if (!response.ok) {
      onStatus(t.habitSaveFailed);
      return;
    }
    const data = (await response.json()) as { rows: HabitRow[] };
    setRows(data.rows);
  }

  async function toggleCheck(habitKey: HabitKey, date: string, next: boolean) {
    if (date > today) return;
    setChecks((current) => {
      const without = current.filter((check) => !(check.habitKey === habitKey && check.date === date));
      return next ? [...without, { habitKey, date }] : without;
    });
    const response = await fetch("/api/habits", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ habitKey, date, checked: next, timeZone: timeZone() }),
    });
    if (!response.ok) {
      onStatus(t.habitSaveFailed);
      void refresh().catch(() => setLoadError(true));
    }
  }

  async function saveWeight(date: string, raw: string) {
    const entered = parseWeightInput(raw);
    const existing = weightByDate.get(date);
    if (entered == null || entered <= 0) {
      if (!existing || raw.trim() !== "") return;
      const response = await fetch(`/api/weights/${existing.id}`, { method: "DELETE" });
      if (!response.ok) onStatus(t.saveWeightFailed);
      else setWeights((current) => current.filter((entry) => entry.id !== existing.id));
      return;
    }
    const response = await fetch("/api/weights", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ date, weight: entered, unit, timeZone: timeZone() }),
    });
    if (!response.ok) {
      onStatus(t.saveWeightFailed);
      return;
    }
    const data = (await response.json()) as { entries: WeightEntry[] };
    setWeights(data.entries.filter((entry) => entry.date >= bounds.from && entry.date <= bounds.to));
  }

  function weightText(date: string): string {
    if (drafts[date] != null) return drafts[date];
    const entry = weightByDate.get(date);
    return entry ? String(roundWeight(kgToUnit(entry.weightKg, unit), 1)) : "";
  }

  const historyDates = datesInRange(bounds.from, bounds.to);
  const historyHabits = HABIT_KEYS;

  return (
    <>
      <SectionTabs lang={lang} history={history} onChange={setHistory} mainLabel={t.habits} />
      {history ? <RangeTabs lang={lang} range={range} onChange={setRange} /> : null}
      {loadError ? <p className="error">{t.habitLoadFailed}</p> : null}
      {!ready ? null : history ? (
        <section className="panel habit-history">
          <h2>{t.history}</h2>
          {historyHabits.map((habitKey) => (
            <div key={habitKey} className="habit-history-row">
              <strong>{habitLabel(habitKey, lang)}</strong>
              {range === "year" ? (
                <p className="habit-year-days">
                  {historyDates
                    .filter((date) =>
                      habitKey === "weight" ? weightByDate.has(date) : checked.has(`${habitKey}:${date}`),
                    )
                    .map((date) =>
                      habitKey === "weight"
                        ? `${date.slice(5)} ${formatWeight(weightByDate.get(date)?.weightKg ?? 0, unit, lang)}`
                        : date.slice(5),
                    )
                    .join(" · ") || t.noHabitChecks}
                </p>
              ) : (
                <div className="habit-days history-days">
                  {historyDates.map((date) => {
                    const on = habitKey === "weight" ? weightByDate.has(date) : checked.has(`${habitKey}:${date}`);
                    return (
                      <span key={date} className={on ? "habit-day checked" : "habit-day"} title={date}>
                        {habitKey === "weight" && on
                          ? String(roundWeight(kgToUnit(weightByDate.get(date)?.weightKg ?? 0, unit), 1))
                          : date.slice(8)}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </section>
      ) : (
        <section className="panel habit-board" data-ready="true">
          <p className="eyebrow">{t.habits}</p>
          <h2>{t.habitTracker}</h2>
          <div className="habit-weekdays" aria-hidden="true">
            <span />
            {week.map((date) => (
              <span key={date}>{weekdayLabel(date, lang)}</span>
            ))}
          </div>
          {rows.length === 0 ? <p className="empty">{t.noHabitRows}</p> : null}
          {rows.map((row) => (
            <div key={row.id} className="habit-row">
              <div className="habit-row-head">
                <select
                  aria-label={t.habitChoice}
                  value={row.habitKey}
                  onChange={(event) => {
                    const habitKey = event.target.value as HabitKey;
                    const next = rows.map((item) => (item.id === row.id ? habitKey : item.habitKey));
                    void saveRows(next);
                  }}
                >
                  {HABIT_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {habitLabel(key, lang)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => void saveRows(rows.filter((item) => item.id !== row.id).map((item) => item.habitKey))}
                >
                  {t.removeRow}
                </button>
              </div>
              <div className="habit-days">
                {week.map((date) => {
                  const future = date > today;
                  if (row.habitKey === "weight") {
                    return (
                      <label key={date} className="habit-day weight-day">
                        <span>{date.slice(8)}</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`${habitLabel("weight", lang)} ${date}`}
                          value={weightText(date)}
                          disabled={future}
                          onChange={(event) => setDrafts((current) => ({ ...current, [date]: event.target.value }))}
                          onBlur={(event) => {
                            const value = event.target.value;
                            setDrafts((current) => {
                              const next = { ...current };
                              delete next[date];
                              return next;
                            });
                            void saveWeight(date, value);
                          }}
                        />
                      </label>
                    );
                  }
                  const on = checked.has(`${row.habitKey}:${date}`);
                  return (
                    <button
                      key={date}
                      type="button"
                      className={on ? "habit-day checked" : "habit-day"}
                      aria-pressed={on}
                      aria-label={`${habitLabel(row.habitKey, lang)} ${date}`}
                      disabled={future}
                      onClick={() => void toggleCheck(row.habitKey, date, !on)}
                    >
                      {on ? "✓" : date.slice(8)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <button
            type="button"
            className="ghost"
            onClick={() => {
              const used = new Set(rows.map((row) => row.habitKey));
              const nextHabit = HABIT_KEYS.find((key) => !used.has(key)) ?? HABIT_KEYS[0];
              void saveRows([...rows.map((row) => row.habitKey), nextHabit]);
            }}
          >
            {t.addRow}
          </button>
        </section>
      )}
    </>
  );
}
