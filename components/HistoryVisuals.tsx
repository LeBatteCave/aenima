"use client";

import { datesInRange, parseLocalDate, rangeBounds } from "@/lib/habit-model";
import { localeFor, messages, type Lang } from "@/lib/i18n";
import { formatWeight, kgToUnit, type WeightUnit } from "@/lib/units";

type WeightPoint = { id: string; date: string; weightKg: number };

export function WeightLine({
  entries,
  unit,
  lang,
}: {
  entries: WeightPoint[];
  unit: WeightUnit;
  lang: Lang;
}) {
  const points = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  if (points.length === 0) return <p className="empty">{messages(lang).noWeights}</p>;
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
  return (
    <svg className="weight-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={messages(lang).weightTrend}>
      <polyline
        points={coords.map((point) => `${point.x},${point.y}`).join(" ")}
        fill="none"
        stroke="#f5c518"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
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

export function HabitBars({
  rows,
}: {
  rows: Array<{ label: string; count: number; total: number }>;
}) {
  return (
    <div className="habit-bars">
      {rows.map((row) => (
        <div key={row.label} className="habit-bar-row">
          <span>{row.label}</span>
          <div className="habit-bar-track">
            <div className="habit-bar-fill" style={{ width: `${row.total ? (row.count / row.total) * 100 : 0}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DaySquares({
  dates,
  done,
  lang,
  leading,
}: {
  dates: string[];
  done: Set<string>;
  lang: Lang;
  leading: number;
}) {
  return (
    <div className="day-squares">
      {Array.from({ length: leading }, (_, index) => (
        <span key={`pad-${index}`} className="day-square pad" />
      ))}
      {dates.map((date) => (
        <span
          key={date}
          className={done.has(date) ? "day-square done" : "day-square"}
          aria-label={parseLocalDate(date).toLocaleDateString(localeFor(lang), { month: "short", day: "numeric" })}
        />
      ))}
    </div>
  );
}

export function MonthSquares({
  dates,
  done,
  today,
  lang,
  leading,
  compact,
}: {
  dates: string[];
  done: Set<string>;
  today: string;
  lang: Lang;
  leading: number;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "month-squares compact" : "month-squares"}>
      {Array.from({ length: leading }, (_, index) => (
        <span key={`pad-${index}`} className="month-square pad" />
      ))}
      {dates.map((date) => {
        const classes = ["month-square"];
        if (done.has(date)) classes.push("done");
        if (date === today) classes.push("today");
        return (
          <span
            key={date}
            className={classes.join(" ")}
            aria-label={parseLocalDate(date).toLocaleDateString(localeFor(lang), { month: "short", day: "numeric" })}
          >
            {compact ? null : parseLocalDate(date).getDate()}
          </span>
        );
      })}
    </div>
  );
}

export function monthDates(today: string): string[] {
  const bounds = rangeBounds("month", today);
  return datesInRange(bounds.from, bounds.to);
}

export function yearDates(today: string): string[] {
  const bounds = rangeBounds("year", today);
  return datesInRange(bounds.from, bounds.to);
}
