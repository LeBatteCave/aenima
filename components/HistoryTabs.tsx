"use client";

import { messages, type Lang } from "@/lib/i18n";
import type { HistoryRange } from "@/lib/habit-model";

export type SectionView = "main" | "history" | "list";

export function SectionTabs({
  lang,
  view,
  onChange,
  mainLabel,
  list,
}: {
  lang: Lang;
  view: SectionView;
  onChange: (view: SectionView) => void;
  mainLabel: string;
  list?: boolean;
}) {
  const t = messages(lang);
  const tabs: Array<[SectionView, string]> = [
    ["main", mainLabel],
    ["history", t.history],
  ];
  if (list) tabs.push(["list", t.list]);
  return (
    <div className={list ? "tabs three" : "tabs"} role="tablist" aria-label={mainLabel}>
      {tabs.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          className={view === id ? "tab selected" : "tab"}
          aria-selected={view === id}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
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
