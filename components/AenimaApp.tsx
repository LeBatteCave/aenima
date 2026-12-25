"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { playMeditationChime, unlockChimeAudio } from "@/lib/chime";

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
type Tab = "timer" | "history";

type Quote = {
  id: string;
  text: string;
  author: string | null;
};

const PRESETS = [5, 10, 15, 20, 30];

function timeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function formatClock(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function formatTotal(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe === 0) return "0 min";
  if (safe < 60) return `${safe}s`;
  const minutes = Math.floor(safe / 60);
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (hours === 0) return `${minutes} min`;
  return `${hours}h ${rem}m`;
}

function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function todayInput() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

type WakeLockSentinel = { release: () => Promise<void> };

export function AenimaApp({
  username,
  displayName,
  isOwner,
}: {
  username: string;
  displayName: string;
  isOwner: boolean;
}) {
  const [tab, setTab] = useState<Tab>("timer");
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
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loadError, setLoadError] = useState("");
  const [mode, setMode] = useState<Mode>("countdown");
  const [preset, setPreset] = useState(10);
  const [customMinutes, setCustomMinutes] = useState("12");
  const [customOpen, setCustomOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [chime, setChime] = useState(true);
  const [status, setStatus] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualDate, setManualDate] = useState(todayInput);
  const [manualMinutes, setManualMinutes] = useState("10");
  const [manualNote, setManualNote] = useState("");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [pendingSignOutAll, setPendingSignOutAll] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [activeQuote, setActiveQuote] = useState<Quote | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [quoteText, setQuoteText] = useState("");
  const [quoteAuthor, setQuoteAuthor] = useState("");
  const [pendingQuoteDelete, setPendingQuoteDelete] = useState<string | null>(null);
  const lastQuoteIdRef = useRef<string | null>(null);

  const startedAtRef = useRef<number | null>(null);
  const accumulatedRef = useRef(0);
  const endAtRef = useRef<number | null>(null);
  const remainingMsRef = useRef(0);
  const finishingRef = useRef(false);
  const phaseRef = useRef<Phase>("idle");
  const modeRef = useRef<Mode>("countdown");
  const targetSecondsRef = useRef(10 * 60);
  const chimeRef = useRef(true);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  phaseRef.current = phase;
  modeRef.current = mode;
  chimeRef.current = chime;

  const targetSeconds = useMemo(() => {
    if (mode === "open") return 0;
    if (customOpen) {
      const minutes = Number(customMinutes);
      if (!Number.isFinite(minutes)) return preset * 60;
      return Math.min(180, Math.max(1, Math.round(minutes))) * 60;
    }
    return preset * 60;
  }, [mode, customOpen, customMinutes, preset]);

  targetSecondsRef.current = targetSeconds;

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
    refresh().catch(() => setLoadError("Could not load your log."));
    if (isOwner) {
      fetch("/api/account", { cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) return;
          const data = (await response.json()) as { inviteCode?: string | null };
          if (data.inviteCode) setInviteCode(data.inviteCode);
        })
        .catch(() => undefined);
      void loadQuotes();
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

  async function saveSession(durationSeconds: number, completedAt: string, note?: string) {
    const response = await fetch("/api/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        completedAt,
        durationSeconds,
        note: note || undefined,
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
    if (chimeRef.current && modeRef.current === "countdown") void playMeditationChime();
    try {
      await saveSession(Math.max(1, Math.round(durationSeconds)), new Date().toISOString());
      setStatus("Session saved.");
    } catch {
      setStatus("Could not save. Try Finish & Save again.");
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

  function startTimer() {
    setStatus("");
    void unlockChimeAudio();
    accumulatedRef.current = 0;
    startedAtRef.current = Date.now();
    remainingMsRef.current = targetSeconds * 1000;
    endAtRef.current = mode === "countdown" ? Date.now() + remainingMsRef.current : null;
    finishingRef.current = false;
    setElapsed(0);
    setPhase("running");
    void requestWakeLock();
  }

  async function loadQuotes() {
    const response = await fetch("/api/quotes", { cache: "no-store" });
    if (!response.ok) return;
    const data = (await response.json()) as { quotes: Quote[] };
    setQuotes(data.quotes);
  }

  async function beginStart() {
    if (quoteLoading) return;
    setQuoteLoading(true);
    try {
      const exclude = lastQuoteIdRef.current ? `&exclude=${encodeURIComponent(lastQuoteIdRef.current)}` : "";
      const response = await fetch(`/api/quotes?random=1${exclude}`, { cache: "no-store" });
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

  async function onAddQuote(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/quotes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: quoteText, author: quoteAuthor }),
    });
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    if (!response.ok) {
      setStatus(data?.error || "Could not add that quote.");
      return;
    }
    setQuoteText("");
    setQuoteAuthor("");
    await loadQuotes();
    setStatus("Quote added.");
  }

  async function removeQuote(id: string) {
    if (pendingQuoteDelete !== id) {
      setPendingQuoteDelete(id);
      return;
    }
    const response = await fetch(`/api/quotes/${id}`, { method: "DELETE" });
    setPendingQuoteDelete(null);
    if (!response.ok) {
      setStatus("Could not delete that quote.");
      return;
    }
    await loadQuotes();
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

  async function testChime() {
    await unlockChimeAudio();
    const result = await playMeditationChime();
    setStatus(result.played ? "Chime played." : "Could not play the chime.");
  }

  async function onManual(event: FormEvent) {
    event.preventDefault();
    const minutes = Number(manualMinutes);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 720) {
      setStatus("Enter a duration between 1 and 720 minutes.");
      return;
    }
    const completed = new Date(`${manualDate}T12:00:00`);
    if (Number.isNaN(completed.getTime())) {
      setStatus("Choose a valid date.");
      return;
    }
    setStatus("");
    try {
      await saveSession(Math.round(minutes * 60), completed.toISOString(), manualNote);
      setManualNote("");
      setStatus("Session logged.");
    } catch {
      setStatus("Could not log that session.");
    }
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
      setStatus("Could not sign out.");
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
      setStatus("Could not delete that session.");
      return;
    }
    await refresh();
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
      setStatus("Invite code copied.");
    } catch {
      setStatus(inviteCode);
    }
  }

  async function regenerateInvite() {
    const response = await fetch("/api/account/invite", { method: "POST" });
    if (!response.ok) {
      setStatus("Could not regenerate the invite code.");
      return;
    }
    const data = (await response.json()) as { inviteCode: string };
    setInviteCode(data.inviteCode);
    setStatus("Invite code regenerated.");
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
      setStatus(data?.error || "Could not update password.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setStatus("Password updated. Other devices were signed out.");
  }

  const manualForm = (
    <form className="manual" onSubmit={onManual}>
      <label>
        Date
        <input type="date" value={manualDate} onChange={(event) => setManualDate(event.target.value)} required />
      </label>
      <label>
        Minutes
        <input
          type="number"
          min={1}
          max={720}
          value={manualMinutes}
          onChange={(event) => setManualMinutes(event.target.value)}
          required
        />
      </label>
      <label className="wide">
        Note
        <input
          type="text"
          maxLength={280}
          placeholder="Optional"
          value={manualNote}
          onChange={(event) => setManualNote(event.target.value)}
        />
      </label>
      <button type="submit" className="ghost wide">
        Save session
      </button>
    </form>
  );

  return (
    <main className="app">
      <header className="top">
        <div>
          <p className="eyebrow">{displayName || username}</p>
          <h1>Ænima</h1>
        </div>
        <div className="top-actions">
          <button type="button" className="account-link" onClick={() => setAccountOpen(true)}>
            Account
          </button>
          <div className="mark small" aria-hidden="true">
            <span>Æ</span>
          </div>
        </div>
      </header>

      <div className="tabs" role="tablist" aria-label="Ænima">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "timer"}
          className={tab === "timer" ? "tab selected" : "tab"}
          onClick={() => setTab("timer")}
        >
          Timer
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "history"}
          className={tab === "history" ? "tab selected" : "tab"}
          onClick={() => setTab("history")}
        >
          History
        </button>
      </div>

      {tab === "timer" ? (
        <>
          <section className="timer-card">
            <div className="mode-row" role="tablist" aria-label="Timer mode">
              <button
                type="button"
                className={mode === "countdown" ? "chip selected" : "chip"}
                disabled={active}
                onClick={() => setMode("countdown")}
              >
                Countdown
              </button>
              <button
                type="button"
                className={mode === "open" ? "chip selected" : "chip"}
                disabled={active}
                onClick={() => setMode("open")}
              >
                Open Stopwatch
              </button>
            </div>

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
                <strong>{formatClock(displaySeconds)}</strong>
                <span>{mode === "countdown" ? "remaining" : phase === "idle" ? "stopwatch" : "elapsed"}</span>
              </div>
            </div>

            {mode === "countdown" && !active ? (
              <div className="presets">
                {PRESETS.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    className={!customOpen && preset === minutes ? "chip selected" : "chip"}
                    onClick={() => {
                      setCustomOpen(false);
                      setPreset(minutes);
                    }}
                  >
                    {minutes} min
                  </button>
                ))}
                <button
                  type="button"
                  className={customOpen ? "chip selected" : "chip"}
                  onClick={() => setCustomOpen(true)}
                >
                  Custom
                </button>
              </div>
            ) : null}

            {mode === "countdown" && customOpen && !active ? (
              <label className="custom">
                Minutes
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={customMinutes}
                  onChange={(event) => setCustomMinutes(event.target.value)}
                />
              </label>
            ) : null}

            <div className="actions">
              {phase === "idle" ? (
                <button type="button" className="primary" onClick={() => void beginStart()} disabled={quoteLoading}>
                  Start
                </button>
              ) : null}
              {phase === "running" ? (
                <button type="button" className="ghost" onClick={pauseTimer}>
                  Pause
                </button>
              ) : null}
              {phase === "paused" ? (
                <button type="button" className="primary" onClick={resumeTimer}>
                  Resume
                </button>
              ) : null}
              {phase === "paused" || phase === "running" ? (
                <button type="button" className="ghost" onClick={() => void finishAndSave()}>
                  Finish & Save
                </button>
              ) : null}
              {phase === "paused" || phase === "running" ? (
                <button type="button" className="ghost" onClick={resetTimer}>
                  Reset
                </button>
              ) : null}
              {phase === "saving" ? <p className="status">Saving…</p> : null}
            </div>

            <div className="chime">
              <label>
                <input type="checkbox" checked={chime} onChange={(event) => setChime(event.target.checked)} />
                Gentle chime when a countdown ends
              </label>
              <button type="button" className="test-chime" onClick={() => void testChime()}>
                Test chime
              </button>
            </div>
          </section>

          <section className="panel compact-log">
            <button type="button" className="account-toggle" onClick={() => setManualOpen((open) => !open)}>
              {manualOpen ? "Hide past session" : "Log a past session"}
            </button>
            {manualOpen ? manualForm : null}
          </section>
        </>
      ) : (
        <>
          <section className="totals">
            <p className="eyebrow">Since you started</p>
            <p className="total">{formatTotal(stats.totalSeconds)}</p>
            <div className="meta">
              <span>
                {stats.sessionCount} {stats.sessionCount === 1 ? "session" : "sessions"}
              </span>
              <span>{stats.startedOn ? `Started ${formatDay(stats.startedOn)}` : "No start date yet"}</span>
              <span>Streak {stats.streak}</span>
            </div>
          </section>

          <section className="panel community">
            <p className="eyebrow">All users</p>
            <h2>Community total</h2>
            <p className="total community-total">{formatTotal(community.totalSeconds)}</p>
            <div className="meta">
              <span>
                {community.sessionCount} {community.sessionCount === 1 ? "session" : "sessions"}
              </span>
              <span>
                {community.meditatorCount} {community.meditatorCount === 1 ? "meditator" : "meditators"}
              </span>
            </div>
          </section>

          <section className="panel">
            <h2>Log a past session</h2>
            {manualForm}
          </section>

          <section className="panel">
            <h2>History</h2>
            {loadError ? <p className="error">{loadError}</p> : null}
            {sessions.length === 0 ? <p className="empty">No sessions yet.</p> : null}
            <ul className="history">
              {sessions.map((session) => (
                <li key={session.id}>
                  <div>
                    <strong>{formatTotal(session.durationSeconds)}</strong>
                    <span>{formatWhen(session.completedAt)}</span>
                    {session.note ? <em>{session.note}</em> : null}
                  </div>
                  <button type="button" className="delete" onClick={() => void removeSession(session.id)}>
                    {pendingDelete === session.id ? "Confirm" : "Delete"}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {accountOpen ? (
        <div className="modal-backdrop" onClick={() => setAccountOpen(false)}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <p className="eyebrow">Account</p>
                <h2 id="account-title">{username}</h2>
              </div>
              <button type="button" className="ghost" onClick={() => setAccountOpen(false)}>
                Close
              </button>
            </div>
            {isOwner ? (
              <div className="invite-box">
                <p className="eyebrow">Invite code</p>
                <p className="invite-code">{inviteCode || "Loading…"}</p>
                <div className="actions">
                  <button type="button" className="ghost" onClick={() => void copyInvite()}>
                    Copy
                  </button>
                  <button type="button" className="ghost" onClick={() => void regenerateInvite()}>
                    Regenerate invite code
                  </button>
                </div>
              </div>
            ) : null}
            {isOwner ? (
              <div className="quote-manager">
                <p className="eyebrow">Meditation Quotes</p>
                <ul className="quote-list">
                  {quotes.map((quote) => (
                    <li key={quote.id}>
                      <div>
                        <strong>{quote.text}</strong>
                        {quote.author ? <span>{quote.author}</span> : null}
                      </div>
                      <button type="button" className="delete" onClick={() => void removeQuote(quote.id)}>
                        {pendingQuoteDelete === quote.id ? "Confirm" : "Delete"}
                      </button>
                    </li>
                  ))}
                </ul>
                <form className="manual" onSubmit={onAddQuote}>
                  <label className="wide">
                    Quote
                    <input
                      type="text"
                      maxLength={500}
                      value={quoteText}
                      onChange={(event) => setQuoteText(event.target.value)}
                      required
                    />
                  </label>
                  <label className="wide">
                    Author
                    <input
                      type="text"
                      maxLength={120}
                      placeholder="Optional"
                      value={quoteAuthor}
                      onChange={(event) => setQuoteAuthor(event.target.value)}
                    />
                  </label>
                  <button type="submit" className="ghost wide">
                    Add quote
                  </button>
                </form>
              </div>
            ) : null}
            <form className="manual" onSubmit={onPassword}>
              <label className="wide">
                Current password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  required
                />
              </label>
              <label className="wide">
                New password
                <input
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  required
                />
              </label>
              <button type="submit" className="ghost wide">
                Change password
              </button>
            </form>
            <div className="account-actions">
              <button type="button" className="ghost" onClick={() => void signOut(false)}>
                Sign out
              </button>
              <button type="button" className="ghost" onClick={() => void signOut(true)}>
                {pendingSignOutAll ? "Confirm sign out all devices" : "Sign out all devices"}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {quoteOpen && activeQuote ? (
        <div className="modal-backdrop quote-backdrop">
          <section className="modal quote-card" role="dialog" aria-modal="true" aria-labelledby="quote-title">
            <p className="eyebrow">Before you begin</p>
            <h2 id="quote-title">A thought for this sit</h2>
            <blockquote>
              <p>{activeQuote.text}</p>
              {activeQuote.author ? <footer>{activeQuote.author}</footer> : null}
            </blockquote>
            <button type="button" className="primary" onClick={confirmReady}>
              I’m ready!
            </button>
            <button
              type="button"
              className="quote-cancel"
              onClick={() => {
                setQuoteOpen(false);
                setActiveQuote(null);
              }}
            >
              Cancel
            </button>
          </section>
        </div>
      ) : null}

      {status ? <p className="toast">{status}</p> : null}
    </main>
  );
}
