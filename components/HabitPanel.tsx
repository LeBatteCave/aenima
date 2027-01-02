"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DeleteButton } from "@/components/DeleteButton";
import { RangeTabs, SectionTabs, type SectionView } from "@/components/HistoryTabs";
import { HabitBars, MonthSquares, WeightLine, monthDates, yearDates } from "@/components/HistoryVisuals";
import {
  HABIT_KEYS,
  localDateKey,
  parseLocalDate,
  rangeBounds,
  weekDates,
  type HabitCheck,
  type HabitChoice,
  type HabitKey,
  type HabitRow,
  type HistoryRange,
} from "@/lib/habit-model";
import { formatDay, localeFor, messages, type Lang } from "@/lib/i18n";
import { formatWeight, kgToUnit, parseWeightInput, roundWeight, type WeightUnit } from "@/lib/units";

type WeightEntry = { id: string; date: string; weightKg: number };

function timeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function habitLabel(key: HabitChoice, lang: Lang): string {
  return key === "" ? "-" : messages(lang).habitNames[key];
}

function habitChoices(lang: Lang): HabitKey[] {
  return [...HABIT_KEYS].sort((left, right) =>
    habitLabel(left, lang).localeCompare(habitLabel(right, lang), lang),
  );
}

function weekLetters(lang: Lang): string[] {
  return lang === "fr" ? ["L", "M", "M", "J", "V", "S", "D"] : ["M", "T", "W", "T", "F", "S", "S"];
}

function mondayPad(date: string): number {
  const weekday = parseLocalDate(date).getDay();
  return weekday === 0 ? 6 : weekday - 1;
}

function shiftMonth(date: string, delta: number): string {
  const parsed = parseLocalDate(date);
  return localDateKey(new Date(parsed.getFullYear(), parsed.getMonth() + delta, 1));
}

function shiftYear(date: string, delta: number): string {
  const parsed = parseLocalDate(date);
  return localDateKey(new Date(parsed.getFullYear() + delta, 0, 1));
}

function countedDates(dates: string[], today: string, current: boolean): string[] {
  return current ? dates.filter((date) => date <= today) : dates;
}

function successScore(dates: string[], habitKey: HabitKey, checked: Set<string>) {
  const done = dates.filter((date) => checked.has(`${habitKey}:${date}`)).length;
  const percent = dates.length === 0 ? 0 : Math.round((done / dates.length) * 100);
  return { done, total: dates.length, percent };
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
  const [view, setView] = useState<SectionView>("main");
  const [range, setRange] = useState<HistoryRange>("week");
  const [today, setToday] = useState(localDateKey());
  const [monthCursor, setMonthCursor] = useState(localDateKey());
  const [yearCursor, setYearCursor] = useState(localDateKey());
  const [historyHabit, setHistoryHabit] = useState<HabitKey | null>(null);
  const [rows, setRows] = useState<HabitRow[]>([]);
  const [checks, setChecks] = useState<HabitCheck[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [allWeights, setAllWeights] = useState<WeightEntry[]>([]);
  const [listChecks, setListChecks] = useState<HabitCheck[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState(false);
  const [ready, setReady] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const history = view === "history";

  const week = useMemo(() => weekDates(today), [today]);
  const bounds = useMemo(() => {
    if (!history) return { from: week[0], to: week[6] };
    if (range === "month") return rangeBounds("month", monthCursor);
    if (range === "year") return rangeBounds("year", yearCursor);
    return rangeBounds(range, today);
  }, [history, range, today, week, monthCursor, yearCursor]);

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

  useEffect(() => {
    if (view !== "list") return;
    let cancelled = false;
    const params = new URLSearchParams({ tz: timeZone(), from: "2000-01-01", to: today });
    void Promise.all([
      fetch("/api/weights", { cache: "no-store" }),
      fetch(`/api/habits?${params}`, { cache: "no-store" }),
    ])
      .then(async ([weightResponse, habitResponse]) => {
        if (weightResponse.status === 401 || habitResponse.status === 401) {
          window.location.reload();
          return null;
        }
        if (!weightResponse.ok || !habitResponse.ok) throw new Error("load");
        const weightData = (await weightResponse.json()) as { entries: WeightEntry[] };
        const habitData = (await habitResponse.json()) as { checks: HabitCheck[] };
        return { entries: weightData.entries, checks: habitData.checks };
      })
      .then((data) => {
        if (!cancelled && data) {
          setAllWeights(data.entries);
          setListChecks(data.checks);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [view]);

  async function removeWeight(id: string) {
    if (pendingDelete !== id) {
      setPendingDelete(id);
      return;
    }
    const response = await fetch(`/api/weights/${id}`, { method: "DELETE" });
    setPendingDelete(null);
    if (!response.ok) {
      onStatus(t.deleteFailed);
      return;
    }
    const data = (await response.json()) as { entries: WeightEntry[] };
    setAllWeights(data.entries);
    setWeights(data.entries.filter((entry) => entry.date >= bounds.from && entry.date <= bounds.to));
  }

  const checked = useMemo(() => {
    const set = new Set(checks.map((check) => `${check.habitKey}:${check.date}`));
    return set;
  }, [checks]);

  const weightByDate = useMemo(() => {
    const map = new Map(weights.map((entry) => [entry.date, entry]));
    return map;
  }, [weights]);

  async function saveRows(next: HabitChoice[]) {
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

  const letters = weekLetters(lang);
  const choices = habitChoices(lang);
  const selectedHabits = rows
    .map((row) => row.habitKey)
    .filter((key): key is HabitKey => key !== "")
    .filter((key, index, keys) => keys.indexOf(key) === index);
  const historyHabits = selectedHabits;
  const monthYearHabit =
    historyHabit && historyHabits.includes(historyHabit) ? historyHabit : (historyHabits[0] ?? null);
  const monthYearHabits = monthYearHabit ? [monthYearHabit] : [];
  const boardRows = useMemo(() => {
    const open: HabitRow[] = [];
    const done: HabitRow[] = [];
    for (const row of rows) {
      const finished =
        row.habitKey === "weight"
          ? weightByDate.has(today)
          : row.habitKey !== "" && checked.has(`${row.habitKey}:${today}`);
      (finished ? done : open).push(row);
    }
    return [...open, ...done];
  }, [rows, checked, weightByDate, today]);

  return (
    <>
      <SectionTabs lang={lang} view={view} onChange={setView} mainLabel={t.habits} list />
      {history ? <RangeTabs lang={lang} range={range} onChange={setRange} /> : null}
      {history && (range === "month" || range === "year") && historyHabits.length > 0 ? (
        <select
          className="habit-history-select"
          aria-label={t.habitChoice}
          value={monthYearHabit ?? ""}
          onChange={(event) => setHistoryHabit(event.target.value as HabitKey)}
        >
          {historyHabits.map((habitKey) => (
            <option key={habitKey} value={habitKey}>
              {habitLabel(habitKey, lang)}
            </option>
          ))}
        </select>
      ) : null}
      {loadError ? <p className="error">{t.habitLoadFailed}</p> : null}
      {!ready ? null : view === "list" ? (
        <section className="panel">
          <h2>{t.list}</h2>
          {historyHabits.map((habitKey) => {
            const habitChecks = listChecks
              .filter((check) => check.habitKey === habitKey)
              .sort((left, right) => right.date.localeCompare(left.date));
            return (
              <div key={habitKey} className="habit-history-row">
                <strong>{habitLabel(habitKey, lang)}</strong>
                {habitKey === "weight" ? (
                  <>
                    {allWeights.length === 0 ? <p className="empty">{t.noWeights}</p> : null}
                    <ul className="history">
                      {allWeights.map((entry) => (
                        <li key={entry.id}>
                          <div>
                            <strong>{formatWeight(entry.weightKg, unit, lang)}</strong>
                            <span>{formatDay(`${entry.date}T12:00:00`, lang)}</span>
                          </div>
                          <DeleteButton
                            confirming={pendingDelete === entry.id}
                            confirmLabel={t.confirm}
                            label={t.deleteWeight}
                            onClick={() => void removeWeight(entry.id)}
                          />
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <ul className="history">
                    {habitChecks.map((check) => (
                      <li key={`${check.habitKey}:${check.date}`}>
                        <div>
                          <span>{formatDay(`${check.date}T12:00:00`, lang)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      ) : history && range === "month" ? (
        <>
          <h2>{t.history}</h2>
          <div className="month-nav">
            <button
              type="button"
              className="ghost"
              aria-label={t.previousMonth}
              onClick={() => setMonthCursor((current) => shiftMonth(current, -1))}
            >
              ‹
            </button>
            <button
              type="button"
              className="ghost"
              aria-label={t.nextMonth}
              onClick={() => setMonthCursor((current) => shiftMonth(current, 1))}
            >
              ›
            </button>
          </div>
          {monthYearHabits.map((habitKey) => {
            if (habitKey === "weight") {
              return (
                <section key={habitKey} className="panel habit-history">
                  <strong>{habitLabel("weight", lang)}</strong>
                  <WeightLine entries={weights} unit={unit} lang={lang} />
                </section>
              );
            }
            const dates = monthDates(monthCursor);
            const done = new Set(dates.filter((date) => checked.has(`${habitKey}:${date}`)));
            const score = successScore(
              countedDates(dates, today, dates[0]?.slice(0, 7) === today.slice(0, 7)),
              habitKey,
              checked,
            );
            const monthTitle = parseLocalDate(dates[0] ?? monthCursor).toLocaleDateString(localeFor(lang), {
              month: "long",
              year: "numeric",
            });
            return (
              <section key={habitKey} className="panel habit-history habit-month-card">
                <strong>{habitLabel(habitKey, lang)}</strong>
                <h2>{monthTitle}</h2>
                <p className="month-count">
                  {score.done}/{score.total} · {score.percent}%
                </p>
                <MonthSquares dates={dates} done={done} today={today} lang={lang} leading={mondayPad(dates[0] ?? monthCursor)} />
              </section>
            );
          })}
        </>
      ) : history && range === "year" ? (
        <>
          <h2>{t.history}</h2>
          <div className="month-nav">
            <button
              type="button"
              className="ghost"
              aria-label={t.previousYear}
              onClick={() => setYearCursor((current) => shiftYear(current, -1))}
            >
              ‹
            </button>
            <button
              type="button"
              className="ghost"
              aria-label={t.nextYear}
              onClick={() => setYearCursor((current) => shiftYear(current, 1))}
            >
              ›
            </button>
          </div>
          {monthYearHabits.map((habitKey) => {
            if (habitKey === "weight") {
              return (
                <section key={habitKey} className="panel habit-history">
                  <strong>{habitLabel("weight", lang)}</strong>
                  <WeightLine entries={weights} unit={unit} lang={lang} />
                </section>
              );
            }
            const year = parseLocalDate(yearCursor).getFullYear();
            const yearScore = successScore(
              countedDates(yearDates(yearCursor), today, String(year) === today.slice(0, 4)),
              habitKey,
              checked,
            );
            return (
              <section key={habitKey} className="panel habit-history habit-month-card">
                <strong>{habitLabel(habitKey, lang)}</strong>
                <h2>{year}</h2>
                <p className="month-count">{yearScore.percent}%</p>
                <div className="year-months">
                  {Array.from({ length: 12 }, (_, month) => {
                    const dates = monthDates(localDateKey(new Date(year, month, 1)));
                    const done = new Set(dates.filter((date) => checked.has(`${habitKey}:${date}`)));
                    const score = successScore(
                      countedDates(dates, today, dates[0]?.slice(0, 7) === today.slice(0, 7)),
                      habitKey,
                      checked,
                    );
                    const label = parseLocalDate(dates[0] ?? yearCursor).toLocaleDateString(localeFor(lang), { month: "short" });
                    return (
                      <div key={label} className="year-month">
                        <p className="year-month-label">{label}</p>
                        <p className="month-count">
                          {score.done}/{score.total} · {score.percent}%
                        </p>
                        <MonthSquares
                          compact
                          dates={dates}
                          done={done}
                          today={today}
                          lang={lang}
                          leading={mondayPad(dates[0] ?? yearCursor)}
                        />
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </>
      ) : history ? (
        <section className="panel habit-history">
          <h2>{t.history}</h2>
          {historyHabits.map((habitKey) => {
            if (habitKey === "weight") {
              return (
                <div key={habitKey} className="habit-history-row">
                  <strong>{habitLabel("weight", lang)}</strong>
                  <WeightLine entries={weights} unit={unit} lang={lang} />
                </div>
              );
            }
            return (
              <div key={habitKey} className="habit-history-row">
                <HabitBars
                  rows={[
                    {
                      label: habitLabel(habitKey, lang),
                      count: week.filter((date) => checked.has(`${habitKey}:${date}`)).length,
                      total: 7,
                    },
                  ]}
                />
              </div>
            );
          })}
        </section>
      ) : (
        <section className="panel habit-board" data-ready="true">
          <p className="eyebrow">{t.habits}</p>
          <h2>{t.habitTracker}</h2>
          {rows.length === 0 ? <p className="empty">{t.noHabitRows}</p> : null}
          {boardRows.map((row) => {
            const finished =
              row.habitKey === "weight"
                ? weightByDate.has(today)
                : row.habitKey !== "" && checked.has(`${row.habitKey}:${today}`);
            return (
            <div key={row.id} className="habit-row">
              <div className="habit-row-head">
                <select
                  className={finished ? "done" : undefined}
                  aria-label={t.habitChoice}
                  value={row.habitKey}
                  onChange={(event) => {
                    const habitKey = event.target.value as HabitChoice;
                    const next = rows.map((item) => (item.id === row.id ? habitKey : item.habitKey));
                    void saveRows(next);
                  }}
                >
                  <option value="">-</option>
                  {choices.map((key) => (
                    <option key={key} value={key}>
                      {habitLabel(key, lang)}
                    </option>
                  ))}
                </select>
                <DeleteButton
                  confirming={false}
                  confirmLabel={t.removeRow}
                  label={t.removeRow}
                  onClick={() => void saveRows(rows.filter((item) => item.id !== row.id).map((item) => item.habitKey))}
                />
              </div>
              {row.habitKey === "" ? null : (
              <div className="habit-days">
                {week.map((date, index) => {
                  const future = date > today;
                  if (row.habitKey === "weight") {
                    return (
                      <label key={date} className="habit-day weight-day">
                        <span className="weight-day-letter">{letters[index]}</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`${habitLabel("weight", lang)} ${letters[index]}`}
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
                      aria-label={`${habitLabel(row.habitKey, lang)} ${letters[index]}`}
                      disabled={future}
                      onClick={() => {
                        if (row.habitKey === "") return;
                        void toggleCheck(row.habitKey, date, !on);
                      }}
                    >
                      {letters[index]}
                    </button>
                  );
                })}
              </div>
              )}
            </div>
            );
          })}
          <button
            type="button"
            className="ghost"
            onClick={() => {
              void saveRows([...rows.map((row) => row.habitKey), ""]);
            }}
          >
            {t.addRow}
          </button>
        </section>
      )}
    </>
  );
}
