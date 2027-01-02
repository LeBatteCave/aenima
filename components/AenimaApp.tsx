"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ContactPanel } from "@/components/ContactPanel";
import { HabitPanel } from "@/components/HabitPanel";
import { RangeTabs, SectionTabs, type SectionView } from "@/components/HistoryTabs";
import { DaySquares, HabitBars, monthDates, yearDates } from "@/components/HistoryVisuals";
import { TrainingPanel } from "@/components/TrainingPanel";
import { inHistoryRange, localDateFromIso, localDateKey, parseLocalDate, weekDates, type HistoryRange } from "@/lib/habit-model";
import { whatsNew } from "@/lib/whats-new";
import { checkHabitToday } from "@/lib/habit-today";
import { WheelColumn } from "@/components/WheelColumn";
import { playMeditationChime, unlockChimeAudio } from "@/lib/chime";
import {
  formatDay,
  formatTotal,
  formatWhen,
  langFromTags,
  messages,
  translateApiError,
  type Lang,
} from "@/lib/i18n";
import { persistLangLocal, readStoredLang } from "@/lib/lang-client";
import {
  DEFAULT_TIMED_SECONDS,
  isTimedSeconds,
  joinTimedSeconds,
  splitTimedSeconds,
} from "@/lib/duration";
import { persistTimedLocal, readStoredTimed } from "@/lib/duration-client";
import { DEFAULT_WEIGHT_UNIT, isWeightUnit, type WeightUnit } from "@/lib/units";

type Session = {
  id: string;
  completedAt: string;
  durationSeconds: number;
  note: string | null;
};

type Stats = {
  totalSeconds: number;
  sessionCount: number;
  startedOn: string | null;
  streak: number;
};

type Community = {
  totalSeconds: number;
  sessionCount: number;
  meditatorCount: number;
};

type Mode = "countdown" | "open";
type Phase = "idle" | "running" | "paused" | "saving";
type Tab = "habits" | "timer" | "training" | "yoga";

type Quote = {
  id: string;
  text: string;
  author: string | null;
};

function timeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function formatClock(totalSeconds: number, padMinutes = false) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  const minuteText = padMinutes ? String(minutes).padStart(2, "0") : String(minutes);
  return `${minuteText}:${String(seconds).padStart(2, "0")}`;
}

type WakeLockSentinel = { release: () => Promise<void> };

function MeditationHistory({
  lang,
  range,
  onRange,
  sessions,
  stats,
  community,
  loadError,
  pendingDelete,
  onDelete,
  list,
}: {
  lang: Lang;
  range: HistoryRange;
  onRange: (range: HistoryRange) => void;
  sessions: Session[];
  stats: Stats;
  community: Community;
  loadError: boolean;
  pendingDelete: string | null;
  onDelete: (id: string) => void;
  list: boolean;
}) {
  const t = messages(lang);
  const today = localDateKey();
  const visible = sessions.filter((session) => inHistoryRange(localDateFromIso(session.completedAt), range, today));
  const done = new Set(visible.map((session) => localDateFromIso(session.completedAt)));
  if (list) {
    return (
      <section className="panel">
        <h2>{t.list}</h2>
        {loadError ? <p className="error">{t.loadLogError}</p> : null}
        {sessions.length === 0 ? <p className="empty">{t.noSessions}</p> : null}
        <ul className="history">
          {sessions.map((session) => (
            <li key={session.id}>
              <div>
                <strong>{formatTotal(session.durationSeconds, lang)}</strong>
                <span>{formatWhen(session.completedAt, lang)}</span>
                {session.note ? <em>{session.note}</em> : null}
              </div>
              <button
                type="button"
                className={pendingDelete === session.id ? "delete confirming" : "delete"}
                aria-label={pendingDelete === session.id ? t.confirm : t.deleteSession}
                onClick={() => onDelete(session.id)}
              >
                {pendingDelete === session.id ? (
                  t.confirm
                ) : (
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                    <path d="M3.2 3.2l9.6 9.6M12.8 3.2L3.2 12.8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                  </svg>
                )}
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  const dates = range === "week" ? weekDates(today) : range === "month" ? monthDates(today) : yearDates(today);
  const weekday = parseLocalDate(dates[0] ?? today).getDay();
  return (
    <>
      <RangeTabs lang={lang} range={range} onChange={onRange} />
      <section className="panel">
        <h2>{t.history}</h2>
        {range === "week" ? (
          <HabitBars rows={[{ label: t.meditation, count: done.size, total: 7 }]} />
        ) : (
          <DaySquares dates={dates} done={done} lang={lang} leading={weekday === 0 ? 6 : weekday - 1} />
        )}
      </section>
      <section className="totals">
        <p className="eyebrow">{t.sinceYouStarted}</p>
        <p className="total">{formatTotal(stats.totalSeconds, lang)}</p>
        <div className="meta">
          <span>
            {stats.sessionCount} {stats.sessionCount === 1 ? t.session : t.sessions}
          </span>
          <span>{stats.startedOn ? `${t.started} ${formatDay(stats.startedOn, lang)}` : t.noStartDate}</span>
          <span>
            {t.streak} {stats.streak}
          </span>
        </div>
      </section>
      <section className="panel community">
        <p className="eyebrow">{t.allUsers}</p>
        <h2>{t.communityTotal}</h2>
        <p className="total community-total">{formatTotal(community.totalSeconds, lang)}</p>
        <div className="meta">
          <span>
            {community.sessionCount} {community.sessionCount === 1 ? t.session : t.sessions}
          </span>
          <span>
            {community.meditatorCount} {community.meditatorCount === 1 ? t.meditator : t.meditators}
          </span>
        </div>
      </section>
    </>
  );
}

export function AenimaApp({
  username,
  displayName,
  isOwner,
  initialLang,
  savedLang,
  savedTimedSeconds,
  savedWeightUnit,
}: {
  username: string;
  displayName: string;
  isOwner: boolean;
  initialLang: Lang;
  savedLang: Lang | null;
  savedTimedSeconds: number | null;
  savedWeightUnit: WeightUnit;
}) {
  const initialTimed = splitTimedSeconds(
    isTimedSeconds(savedTimedSeconds) ? savedTimedSeconds : DEFAULT_TIMED_SECONDS,
  );
  const [lang, setLang] = useState<Lang>(savedLang ?? initialLang);
  const [unit, setUnit] = useState<WeightUnit>(isWeightUnit(savedWeightUnit) ? savedWeightUnit : DEFAULT_WEIGHT_UNIT);
  const [tab, setTab] = useState<Tab>("habits");
  const [meditationView, setMeditationView] = useState<SectionView>("main");
  const [pendingClear, setPendingClear] = useState(false);
  const [meditationRange, setMeditationRange] = useState<HistoryRange>("week");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [stats, setStats] = useState<Stats>({
    totalSeconds: 0,
    sessionCount: 0,
    startedOn: null,
    streak: 0,
  });
  const [community, setCommunity] = useState<Community>({
    totalSeconds: 0,
    sessionCount: 0,
    meditatorCount: 0,
  });
  const [inviteCode, setInviteCode] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [mode, setMode] = useState<Mode>("countdown");
  const [hours, setHours] = useState(initialTimed.hours);
  const [minutes, setMinutes] = useState(initialTimed.minutes);
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [status, setStatus] = useState("");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [pendingSignOutAll, setPendingSignOutAll] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [activeQuote, setActiveQuote] = useState<Quote | null>(null);
  const lastQuoteIdRef = useRef<string | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const langRef = useRef<Lang>(savedLang ?? initialLang);
  const t = messages(lang);
  langRef.current = lang;

  const startedAtRef = useRef<number | null>(null);
  const accumulatedRef = useRef(0);
  const endAtRef = useRef<number | null>(null);
  const remainingMsRef = useRef(0);
  const finishingRef = useRef(false);
  const phaseRef = useRef<Phase>("idle");
  const modeRef = useRef<Mode>("countdown");
  const targetSecondsRef = useRef(10 * 60);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  phaseRef.current = phase;
  modeRef.current = mode;

  const targetSeconds = useMemo(() => {
    if (mode === "open") return 0;
    return (hours * 60 + minutes) * 60;
  }, [mode, hours, minutes]);

  targetSecondsRef.current = targetSeconds;
  const timedReady = mode === "open" || targetSeconds > 0;

  const copy = useCallback(() => messages(langRef.current), []);

  const saveLanguage = useCallback(async (next: Lang) => {
    const response = await fetch("/api/account/language", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ language: next }),
    });
    if (!response.ok) setStatus(messages(next).languageSaveFailed);
  }, []);

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/sessions?tz=${encodeURIComponent(timeZone())}`, {
      cache: "no-store",
    });
    if (response.status === 401) {
      window.location.reload();
      return;
    }
    if (!response.ok) throw new Error("load");
    const data = (await response.json()) as { sessions: Session[]; stats: Stats; community: Community };
    setSessions(data.sessions);
    setStats(data.stats);
    setCommunity(data.community);
  }, []);

  useEffect(() => {
    const stored = readStoredLang();
    const browser = langFromTags(navigator.languages?.length ? navigator.languages : [navigator.language]);
    const next = savedLang ?? stored ?? initialLang ?? browser;
    setLang(next);
    persistLangLocal(next);
    if (savedLang !== next) void saveLanguage(next);
  }, [initialLang, savedLang, saveLanguage]);

  useEffect(() => {
    const stored = readStoredTimed();
    const next = isTimedSeconds(savedTimedSeconds)
      ? savedTimedSeconds
      : stored ?? DEFAULT_TIMED_SECONDS;
    const split = splitTimedSeconds(next);
    setHours(split.hours);
    setMinutes(split.minutes);
    if (isTimedSeconds(next) && next !== DEFAULT_TIMED_SECONDS) persistTimedLocal(next);
    if (!isTimedSeconds(savedTimedSeconds) && stored) {
      persistTimedLocal(stored);
      void fetch("/api/account/duration", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ seconds: stored }),
      });
    } else if (isTimedSeconds(savedTimedSeconds)) {
      persistTimedLocal(savedTimedSeconds);
    }
  }, [savedTimedSeconds]);

  useEffect(() => {
    refresh().catch(() => setLoadError(true));
    if (isOwner) {
      fetch("/api/account", { cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) return;
          const data = (await response.json()) as { inviteCode?: string | null };
          if (data.inviteCode) setInviteCode(data.inviteCode);
        })
        .catch(() => undefined);
    }
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, [refresh, isOwner]);

  useEffect(() => {
    if (!status) return;
    const id = window.setTimeout(() => setStatus(""), 2400);
    return () => window.clearTimeout(id);
  }, [status]);

  useEffect(() => {
    if (!menuOpen) return;
    const menu = menuRef.current;
    const items = () => Array.from(menu?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? []);
    items()[0]?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        menuButtonRef.current?.focus();
        return;
      }
      const list = items();
      if (list.length === 0) return;
      const index = list.indexOf(document.activeElement as HTMLElement);
      if (event.key === "ArrowDown") {
        event.preventDefault();
        list[(index + 1) % list.length]?.focus();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        list[(index - 1 + list.length) % list.length]?.focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        list[0]?.focus();
      } else if (event.key === "End") {
        event.preventDefault();
        list[list.length - 1]?.focus();
      }
    };

    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menu?.contains(target) || menuButtonRef.current?.contains(target)) return;
      setMenuOpen(false);
    };

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [menuOpen]);

  const releaseWakeLock = useCallback(async () => {
    const lock = wakeLockRef.current;
    wakeLockRef.current = null;
    if (!lock) return;
    await lock.release().catch(() => undefined);
  }, []);

  const requestWakeLock = useCallback(async () => {
    const wake = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinel> } };
    if (!wake.wakeLock || document.visibilityState !== "visible") return;
    try {
      wakeLockRef.current = await wake.wakeLock.request("screen");
    } catch {
      wakeLockRef.current = null;
    }
  }, []);

  const currentElapsed = useCallback(() => {
    if (modeRef.current === "countdown" && endAtRef.current != null) {
      const remaining = Math.max(0, endAtRef.current - Date.now());
      return Math.max(0, targetSecondsRef.current - remaining / 1000);
    }
    const started = startedAtRef.current;
    if (started == null) return accumulatedRef.current;
    return accumulatedRef.current + (Date.now() - started) / 1000;
  }, []);

  const completeIfDue = useCallback(() => {
    if (phaseRef.current !== "running" || modeRef.current !== "countdown" || finishingRef.current) return;
    if (endAtRef.current == null) return;
    if (Date.now() < endAtRef.current) return;
    finishingRef.current = true;
    void completeSession(targetSecondsRef.current);
  }, []);

  useEffect(() => {
    if (phase !== "running") return;
    const tick = () => {
      setElapsed(currentElapsed());
      completeIfDue();
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [phase, currentElapsed, completeIfDue]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (phaseRef.current !== "running") return;
      setElapsed(currentElapsed());
      completeIfDue();
      void requestWakeLock();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [completeIfDue, currentElapsed, requestWakeLock]);

  async function saveSession(durationSeconds: number) {
    const response = await fetch("/api/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        durationSeconds,
        timeZone: timeZone(),
      }),
    });
    if (response.status === 401) {
      window.location.reload();
      return;
    }
    if (!response.ok) throw new Error("save");
    const data = (await response.json()) as { stats: Stats; community: Community };
    setStats(data.stats);
    setCommunity(data.community);
    await refresh();
  }

  async function completeSession(durationSeconds: number) {
    setPhase("saving");
    phaseRef.current = "saving";
    void releaseWakeLock();
    if (modeRef.current === "countdown") void playMeditationChime();
    try {
      await saveSession(Math.max(1, Math.round(durationSeconds)));
      await checkHabitToday("meditation").catch(() => undefined);
      setStatus(copy().sessionSaved);
    } catch {
      setStatus(copy().saveFailed);
      finishingRef.current = false;
      setPhase("paused");
      return;
    }
    resetTimer();
  }

  function resetTimer() {
    startedAtRef.current = null;
    accumulatedRef.current = 0;
    endAtRef.current = null;
    remainingMsRef.current = 0;
    finishingRef.current = false;
    setElapsed(0);
    setPhase("idle");
    void releaseWakeLock();
  }

  function rememberTimedDuration() {
    if (modeRef.current !== "countdown") return;
    const seconds = joinTimedSeconds(hours, minutes);
    if (!isTimedSeconds(seconds)) return;
    persistTimedLocal(seconds);
    void fetch("/api/account/duration", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ seconds }),
    });
  }

  function startTimer() {
    setStatus("");
    void unlockChimeAudio();
    rememberTimedDuration();
    accumulatedRef.current = 0;
    startedAtRef.current = Date.now();
    remainingMsRef.current = targetSeconds * 1000;
    endAtRef.current = mode === "countdown" ? Date.now() + remainingMsRef.current : null;
    finishingRef.current = false;
    setElapsed(0);
    setPhase("running");
    void requestWakeLock();
  }

  async function beginStart() {
    if (quoteLoading || !timedReady) return;
    setQuoteLoading(true);
    try {
      const exclude = lastQuoteIdRef.current ? `&exclude=${encodeURIComponent(lastQuoteIdRef.current)}` : "";
      const response = await fetch(`/api/quotes?random=1&lang=${langRef.current}${exclude}`, { cache: "no-store" });
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      const data = response.ok ? ((await response.json()) as { quote: Quote | null }) : { quote: null };
      if (!data.quote) {
        startTimer();
        return;
      }
      lastQuoteIdRef.current = data.quote.id;
      setActiveQuote(data.quote);
      setQuoteOpen(true);
    } catch {
      startTimer();
    } finally {
      setQuoteLoading(false);
    }
  }

  function confirmReady() {
    void unlockChimeAudio();
    setQuoteOpen(false);
    setActiveQuote(null);
    startTimer();
  }

  function pauseTimer() {
    const elapsedNow = currentElapsed();
    accumulatedRef.current = elapsedNow;
    startedAtRef.current = null;
    if (mode === "countdown" && endAtRef.current != null) {
      remainingMsRef.current = Math.max(0, endAtRef.current - Date.now());
    }
    endAtRef.current = null;
    setElapsed(elapsedNow);
    setPhase("paused");
    void releaseWakeLock();
  }

  function resumeTimer() {
    void unlockChimeAudio();
    startedAtRef.current = Date.now();
    if (mode === "countdown") {
      endAtRef.current = Date.now() + remainingMsRef.current;
    }
    setPhase("running");
    void requestWakeLock();
  }

  async function finishAndSave() {
    const duration = currentElapsed();
    if (duration < 1) return;
    const saved = mode === "countdown" ? Math.min(duration, targetSeconds) : duration;
    await completeSession(saved);
  }

  function chooseHours(next: number) {
    if (phaseRef.current !== "idle") return;
    setHours(next);
    setMode("countdown");
  }

  function chooseMinutes(next: number) {
    if (phaseRef.current !== "idle") return;
    setMinutes(next);
    setMode("countdown");
  }

  async function clearHistory() {
    const response = await fetch("/api/history/clear", { method: "POST" });
    setPendingClear(false);
    if (response.status === 401) {
      window.location.reload();
      return;
    }
    if (!response.ok) {
      setStatus(t.historyDeleteFailed);
      return;
    }
    setSessions([]);
    setStatus(t.historyDeleted);
    window.location.reload();
  }

  async function signOut(allDevices: boolean) {
    if (allDevices && !pendingSignOutAll) {
      setPendingSignOutAll(true);
      return;
    }
    const response = await fetch(allDevices ? "/api/logout-all" : "/api/logout", {
      method: "POST",
    });
    if (!response.ok && response.status !== 401) {
      setStatus(t.signOutFailed);
      setPendingSignOutAll(false);
      return;
    }
    window.location.reload();
  }

  async function removeSession(id: string) {
    if (pendingDelete !== id) {
      setPendingDelete(id);
      return;
    }
    const response = await fetch(`/api/sessions/${id}?tz=${encodeURIComponent(timeZone())}`, {
      method: "DELETE",
    });
    setPendingDelete(null);
    if (!response.ok) {
      setStatus(t.deleteFailed);
      return;
    }
    await refresh();
  }

  async function chooseLang(next: Lang) {
    setLang(next);
    persistLangLocal(next);
    await saveLanguage(next);
  }

  async function chooseUnit(next: WeightUnit) {
    setUnit(next);
    const response = await fetch("/api/account/unit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ unit: next }),
    });
    if (!response.ok) setStatus(t.unitSaveFailed);
  }

  const displaySeconds =
    mode === "countdown" ? Math.max(0, targetSeconds - (phase === "idle" ? 0 : elapsed)) : phase === "idle" ? 0 : elapsed;
  const progress =
    mode === "countdown" && targetSeconds > 0
      ? Math.min(1, (phase === "idle" ? 0 : elapsed) / targetSeconds)
      : mode === "open" && phase !== "idle"
        ? (elapsed % 60) / 60
        : 0;
  const ring = 2 * Math.PI * 108;
  const active = phase === "running" || phase === "paused" || phase === "saving";

  async function copyInvite() {
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
      setStatus(t.inviteCopied);
    } catch {
      setStatus(inviteCode);
    }
  }

  async function regenerateInvite() {
    const response = await fetch("/api/account/invite", { method: "POST" });
    if (!response.ok) {
      setStatus(t.inviteRegenerateFailed);
      return;
    }
    const data = (await response.json()) as { inviteCode: string };
    setInviteCode(data.inviteCode);
    setStatus(t.inviteRegenerated);
  }

  async function onPassword(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/account", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    if (!response.ok) {
      setStatus(translateApiError(lang, data?.error, t.passwordUpdateFailed));
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setStatus(t.passwordUpdated);
  }

  return (
    <main className="app">
      <header className="top">
        <div className="top-identity">
          <div className="menu-wrap">
            <button
              ref={menuButtonRef}
              type="button"
              className="menu-logo"
              aria-label={t.menu}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-controls="app-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <svg className="logo-house" viewBox="0 0 44 44" aria-hidden="true">
                <path d="M22 3.2 2.4 19.2h4.4V41h30.4V19.2h4.4L22 3.2Z" fill="#ffffff" />
              </svg>
              <span aria-hidden="true">Æ</span>
            </button>
            {menuOpen ? (
              <div
                ref={menuRef}
                id="app-menu"
                className="app-menu"
                role="menu"
                aria-label={t.menu}
              >
                {(
                  [
                    ["habits", t.habits],
                    ["timer", t.meditation],
                    ["training", t.training],
                    ["yoga", t.yogaStretch],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="menuitem"
                    className={!accountOpen && !contactOpen && !whyOpen && !whatsNewOpen && tab === id ? "menu-item selected" : "menu-item"}
                    aria-current={!accountOpen && !contactOpen && !whyOpen && !whatsNewOpen && tab === id ? "page" : undefined}
                    onClick={() => {
                      setTab(id);
                      setAccountOpen(false);
                      setContactOpen(false);
                      setWhyOpen(false);
                      setWhatsNewOpen(false);
                      setMenuOpen(false);
                    }}
                  >
                    {label}
                  </button>
                ))}
                <div className="menu-lang" role="group" aria-label={t.language}>
                  <button
                    type="button"
                    role="menuitem"
                    className={lang === "en" ? "menu-item selected" : "menu-item"}
                    onClick={() => {
                      void chooseLang("en");
                      setMenuOpen(false);
                    }}
                  >
                    {t.english}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={lang === "fr" ? "menu-item selected" : "menu-item"}
                    onClick={() => {
                      void chooseLang("fr");
                      setMenuOpen(false);
                    }}
                  >
                    {t.french}
                  </button>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  className={accountOpen ? "menu-item selected" : "menu-item"}
                  onClick={() => {
                    setAccountOpen(true);
                    setMenuOpen(false);
                  }}
                >
                  {t.settings}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={contactOpen && !whyOpen && !whatsNewOpen ? "menu-item selected" : "menu-item"}
                  onClick={() => {
                    setContactOpen(true);
                    setWhyOpen(false);
                    setWhatsNewOpen(false);
                    setAccountOpen(false);
                    setMenuOpen(false);
                  }}
                >
                  {t.contactUs}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={whatsNewOpen && !whyOpen ? "menu-item selected" : "menu-item"}
                  onClick={() => {
                    setWhatsNewOpen(true);
                    setContactOpen(false);
                    setWhyOpen(false);
                    setAccountOpen(false);
                    setMenuOpen(false);
                  }}
                >
                  {t.whatsNew}
                </button>
              </div>
            ) : null}
          </div>
          <p className="eyebrow username">{displayName || username}</p>
        </div>
        <button
          type="button"
          className="app-name"
          onClick={() => {
            setWhyOpen(true);
            setContactOpen(false);
            setWhatsNewOpen(false);
            setAccountOpen(false);
            setMenuOpen(false);
          }}
        >
          <h1>Ænima</h1>
        </button>
      </header>

      {whyOpen ? (
        <section className="panel why-page">
          <h2>{t.whyAenima}</h2>
          {t.whyAenimaParagraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <button type="button" className="ghost" onClick={() => setWhyOpen(false)}>
            {t.close}
          </button>
        </section>
      ) : whatsNewOpen ? (
        <section className="panel whats-new-page">
          <h2>{t.whatsNew}</h2>
          {whatsNew.map((entry) => (
            <article key={entry.version}>
              <h3>{entry.version}</h3>
              <ul>
                {entry[lang].map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>
      ) : contactOpen ? (
        <ContactPanel lang={lang} isOwner={isOwner} onStatus={setStatus} />
      ) : tab === "habits" ? (
        <HabitPanel lang={lang} unit={unit} onStatus={setStatus} />
      ) : tab === "timer" ? (
        <>
          <SectionTabs
            lang={lang}
            view={meditationView}
            mainLabel={t.meditation}
            list
            onChange={setMeditationView}
          />
          {meditationView !== "main" ? (
            <MeditationHistory
              lang={lang}
              range={meditationRange}
              onRange={setMeditationRange}
              sessions={sessions}
              stats={stats}
              community={community}
              loadError={loadError}
              pendingDelete={pendingDelete}
              onDelete={(id) => void removeSession(id)}
              list={meditationView === "list"}
            />
          ) : (
        <section className="timer-card">
          <div className={`ring-wrap ${phase === "running" ? "running" : ""}`}>
            <svg viewBox="0 0 240 240" className="ring" aria-hidden="true">
              <circle className="ring-track" cx="120" cy="120" r="108" />
              <circle
                className="ring-progress"
                cx="120"
                cy="120"
                r="108"
                strokeDasharray={ring}
                strokeDashoffset={ring * (1 - progress)}
              />
            </svg>
            <div className="clock">
              <strong>{formatClock(displaySeconds, mode === "open")}</strong>
              <span>{mode === "countdown" ? t.remaining : t.elapsed}</span>
            </div>
          </div>

          <div className="duration-picker" role="group" aria-label={t.meditationOptions}>
            <div className="wheels">
              <WheelColumn
                min={0}
                max={12}
                value={hours}
                onChange={chooseHours}
                disabled={active}
                label={t.hours}
                ariaLabel={t.hoursWheel}
              />
              <WheelColumn
                min={0}
                max={59}
                value={minutes}
                onChange={chooseMinutes}
                disabled={active}
                label={t.minutes}
                ariaLabel={t.minutesWheel}
              />
            </div>
            <button
              type="button"
              className={mode === "open" ? "chip selected stopwatch" : "chip stopwatch"}
              disabled={active}
              onClick={() => setMode("open")}
            >
              {t.stopwatch}
            </button>
          </div>

          <div className="actions">
            {phase === "idle" ? (
              <button
                type="button"
                className="primary"
                onClick={() => void beginStart()}
                disabled={quoteLoading || !timedReady}
              >
                {t.start}
              </button>
            ) : null}
            {phase === "running" ? (
              <button type="button" className="ghost" onClick={pauseTimer}>
                {t.pause}
              </button>
            ) : null}
            {phase === "paused" ? (
              <button type="button" className="primary" onClick={resumeTimer}>
                {t.resume}
              </button>
            ) : null}
            {phase === "paused" || phase === "running" ? (
              <button type="button" className="ghost" onClick={() => void finishAndSave()}>
                {t.finishSave}
              </button>
            ) : null}
            {phase === "paused" || phase === "running" ? (
              <button type="button" className="ghost" onClick={resetTimer}>
                {t.reset}
              </button>
            ) : null}
            {phase === "saving" ? <p className="status">{t.saving}</p> : null}
          </div>
        </section>
          )}
        </>
      ) : (
        <TrainingPanel key={tab} lang={lang} unit={unit} section={tab === "yoga" ? "yoga" : "training"} onStatus={setStatus} />
      )}

      {accountOpen ? (
        <div
          className="modal-backdrop"
          onClick={() => {
            setAccountOpen(false);
            setPendingClear(false);
          }}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <p className="eyebrow">{t.settings}</p>
                <h2 id="account-title">{username}</h2>
              </div>
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  setAccountOpen(false);
                  setPendingClear(false);
                }}
              >
                {t.close}
              </button>
            </div>
            <div className="lang-block">
              <p>{t.unit}</p>
              <div className="lang-switch" role="group" aria-label={t.unit}>
                <button type="button" className={unit === "lb" ? "chip selected" : "chip"} onClick={() => void chooseUnit("lb")}>
                  {t.pounds}
                </button>
                <button type="button" className={unit === "kg" ? "chip selected" : "chip"} onClick={() => void chooseUnit("kg")}>
                  {t.kilograms}
                </button>
              </div>
            </div>
            {isOwner ? (
              <div className="invite-box">
                <p className="eyebrow">{t.inviteCode}</p>
                <p className="invite-code">{inviteCode || t.loading}</p>
                <div className="actions">
                  <button type="button" className="ghost" onClick={() => void copyInvite()}>
                    {t.copy}
                  </button>
                  <button type="button" className="ghost" onClick={() => void regenerateInvite()}>
                    {t.regenerateInvite}
                  </button>
                </div>
              </div>
            ) : null}
            <form className="manual" onSubmit={onPassword}>
              <label className="wide">
                {t.currentPassword}
                <input
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  required
                />
              </label>
              <label className="wide">
                {t.newPassword}
                <input
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  required
                />
              </label>
              <button type="submit" className="ghost wide">
                {t.changePassword}
              </button>
            </form>
            <button
              type="button"
              className="ghost wide"
              onClick={() => {
                if (!pendingClear) {
                  setPendingClear(true);
                  return;
                }
                void clearHistory();
              }}
            >
              {pendingClear ? t.confirmDeleteAllHistory : t.deleteAllHistory}
            </button>
            <div className="account-actions">
              <button type="button" className="ghost" onClick={() => void signOut(false)}>
                {t.signOut}
              </button>
              <button type="button" className="ghost" onClick={() => void signOut(true)}>
                {pendingSignOutAll ? t.confirmSignOutAll : t.signOutAll}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {quoteOpen && activeQuote ? (
        <div className="modal-backdrop quote-backdrop">
          <section className="modal quote-card" role="dialog" aria-modal="true" aria-labelledby="quote-title">
            <p className="eyebrow">{t.beforeYouBegin}</p>
            <h2 id="quote-title">{t.quoteTitle}</h2>
            <blockquote>
              <p>{activeQuote.text}</p>
              {activeQuote.author ? <footer>{activeQuote.author}</footer> : null}
            </blockquote>
            <button type="button" className="primary" onClick={confirmReady}>
              {t.ready}
            </button>
            <button
              type="button"
              className="quote-cancel"
              onClick={() => {
                setQuoteOpen(false);
                setActiveQuote(null);
              }}
            >
              {t.cancel}
            </button>
          </section>
        </div>
      ) : null}

      {status ? <p className="toast">{status}</p> : null}
    </main>
  );
}
