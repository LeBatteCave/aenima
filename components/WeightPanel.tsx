"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DeleteButton } from "@/components/DeleteButton";
import { RangeTabs, SectionTabs, type SectionView } from "@/components/HistoryTabs";
import { WeightLine } from "@/components/HistoryVisuals";
import { inHistoryRange, localDateKey, type HistoryRange } from "@/lib/habit-model";
import { formatDay, messages, type Lang } from "@/lib/i18n";
import { formatWeight, kgToUnit, parseWeightInput, roundWeight, type WeightUnit } from "@/lib/units";

type Entry = {
  id: string;
  date: string;
  weightKg: number;
};

function localToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function timeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function WeightChart({ entries, unit, lang, label }: { entries: Entry[]; unit: WeightUnit; lang: Lang; label: string }) {
  const points = useMemo(() => [...entries].sort((a, b) => a.date.localeCompare(b.date)), [entries]);
  if (points.length === 0) return null;

  const width = 320;
  const height = 168;
  const padX = 16;
  const padY = 28;
  const values = points.map((entry) => kgToUnit(entry.weightKg, unit));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const coords = points.map((entry, index) => {
    const x = points.length === 1 ? width / 2 : padX + (index * (width - padX * 2)) / (points.length - 1);
    const y = padY + ((max - kgToUnit(entry.weightKg, unit)) * (height - padY * 2)) / span;
    return { x, y, entry };
  });
  const line = coords.map((point) => `${point.x},${point.y}`).join(" ");

  return (
    <svg className="weight-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <polyline points={line} fill="none" stroke="#f5c518" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {coords.map((point) => (
        <circle key={point.entry.id} cx={point.x} cy={point.y} r="3.5" fill="#1da1f2" />
      ))}
      <text x={padX} y={16} fill="#8d8d96" fontSize="10">
        {formatWeight(Math.max(...points.map((entry) => entry.weightKg)), unit, lang)}
      </text>
      <text x={padX} y={height - 8} fill="#8d8d96" fontSize="10">
        {formatWeight(Math.min(...points.map((entry) => entry.weightKg)), unit, lang)}
      </text>
    </svg>
  );
}

export function WeightPanel({
  lang,
  unit,
  onStatus,
}: {
  lang: Lang;
  unit: WeightUnit;
  onStatus: (message: string) => void;
}) {
  const t = messages(lang);
  const today = localToday();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [view, setView] = useState<SectionView>("main");
  const [historyRange, setHistoryRange] = useState<HistoryRange>("week");
  const [editing, setEditing] = useState(false);
  const unitRef = useRef(unit);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/weights", { cache: "no-store" });
    if (response.status === 401) {
      window.location.reload();
      return;
    }
    if (!response.ok) throw new Error("load");
    const data = (await response.json()) as { entries: Entry[] };
    setEntries(data.entries);
    setLoadError(false);
    return data.entries;
  }, []);

  useEffect(() => {
    refresh().catch(() => setLoadError(true));
  }, [refresh]);

  useEffect(() => {
    setEditing(false);
  }, [date]);

  useEffect(() => {
    if (editing) return;
    const match = entries.find((entry) => entry.date === date);
    setWeight(match ? String(roundWeight(kgToUnit(match.weightKg, unit), 1)) : "");
  }, [date, editing, entries, unit]);

  useEffect(() => {
    if (unitRef.current === unit) return;
    const previous = unitRef.current;
    unitRef.current = unit;
    const entered = parseWeightInput(weight);
    if (entered == null) return;
    const kg = previous === "lb" ? entered / 2.2046226218487757 : entered;
    setWeight(String(roundWeight(kgToUnit(kg, unit), 1)));
  }, [unit, weight]);

  async function saveWeight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formWeight = new FormData(event.currentTarget).get("weight");
    const entered = parseWeightInput(typeof formWeight === "string" ? formWeight : weight);
    if (entered == null || entered <= 0) {
      onStatus(t.saveWeightFailed);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/weights", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ date, weight: entered, unit, timeZone: timeZone() }),
      });
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (!response.ok) throw new Error("save");
      const data = (await response.json()) as { entries: Entry[] };
      setEntries(data.entries);
      setEditing(false);
    } catch {
      onStatus(t.saveWeightFailed);
    } finally {
      setBusy(false);
    }
  }

  async function removeEntry(id: string) {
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
    const data = (await response.json()) as { entries: Entry[] };
    setEntries(data.entries);
  }

  const visibleEntries = entries.filter((entry) => inHistoryRange(entry.date, historyRange, localDateKey()));

  return (
    <>
      <SectionTabs lang={lang} view={view} onChange={setView} mainLabel={t.weight} list />
      {view === "history" ? (
        <>
          <RangeTabs lang={lang} range={historyRange} onChange={setHistoryRange} />
          <section className="panel">
            <h2>{t.history}</h2>
            <WeightLine entries={visibleEntries} unit={unit} lang={lang} />
          </section>
        </>
      ) : view === "list" ? (
        <>
          <section className="panel">
            <h2>{t.list}</h2>
            {loadError ? <p className="error">{t.loadWeightError}</p> : null}
            {loadError ? null : entries.length === 0 ? <p className="empty">{t.noWeights}</p> : null}
            <ul className="history">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <div>
                    <strong>{formatWeight(entry.weightKg, unit, lang)}</strong>
                    <span>{formatDay(`${entry.date}T12:00:00`, lang)}</span>
                  </div>
                  <DeleteButton
                    confirming={pendingDelete === entry.id}
                    confirmLabel={t.confirm}
                    label={t.deleteWeight}
                    onClick={() => void removeEntry(entry.id)}
                  />
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : (
        <>
      <section className="panel">
        <h2>{date === today ? t.todayWeight : t.weight}</h2>
        <form className="stack-form" onSubmit={(event) => void saveWeight(event)}>
          <label>
            {t.weightDate}
            <input type="date" value={date} max={today} onChange={(event) => setDate(event.target.value)} required />
          </label>
          <label>
            {t.weight} ({unit})
            <input
              type="text"
              name="weight"
              inputMode="decimal"
              value={weight}
              onChange={(event) => {
                setEditing(true);
                setWeight(event.target.value);
              }}
              required
            />
          </label>
          <button type="submit" className="primary" disabled={busy}>
            {t.saveWeight}
          </button>
        </form>
      </section>

      <section className="panel">
        <h2>{t.weightTrend}</h2>
        {entries.length === 0 ? <p className="empty">{t.noWeights}</p> : <WeightChart entries={entries} unit={unit} lang={lang} label={t.weightTrend} />}
      </section>

        </>
      )}
    </>
  );
}
