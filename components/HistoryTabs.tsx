"use client";

import { messages, type Lang } from "@/lib/i18n";
import type { HistoryRange } from "@/lib/habit-model";

export function SectionTabs({
  lang,
  history,
  onChange,
  mainLabel,
}: {
  lang: Lang;
  history: boolean;
  onChange: (history: boolean) => void;
  mainLabel: string;
}) {
  const t = messages(lang);
  return (
    <div className="tabs" role="tablist" aria-label={mainLabel}>
      <button type="button" role="tab" className={history ? "tab" : "tab selected"} aria-selected={!history} onClick={() => onChange(false)}>
        {mainLabel}
      </button>
      <button type="button" role="tab" className={history ? "tab selected" : "tab"} aria-selected={history} onClick={() => onChange(true)}>
        {t.history}
      </button>
    </div>
  );
}

export function RangeTabs({
  lang,
  range,
  onChange,
}: {
  lang: Lang;
  range: HistoryRange;
  onChange: (range: HistoryRange) => void;
}) {
  const t = messages(lang);
  const options: Array<[HistoryRange, string]> = [
    ["week", t.week],
    ["month", t.month],
    ["year", t.year],
  ];
  return (
    <div className="range-tabs" role="tablist" aria-label={t.history}>
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          className={range === id ? "chip selected" : "chip"}
          aria-selected={range === id}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
