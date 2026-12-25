"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";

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

function playChime() {
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
  gain.connect(ctx.destination);

  for (const [freq, delay] of [
    [523.25, 0],
    [659.25, 0.18],
  ] as const) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    osc.connect(gain);
    osc.start(now + delay);
    osc.stop(now + 1.9);
  }
  window.setTimeout(() => ctx.close().catch(() => undefined), 2200);
}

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

  const startedAtRef = useRef<number | null>(null);
  const accumulatedRef = useRef(0);
  const finishingRef = useRef(false);

  const targetSeconds = useMemo(() => {
    if (mode === "open") return 0;
    if (customOpen) {
      const minutes = Number(customMinutes);
      if (!Number.isFinite(minutes)) return preset * 60;
      return Math.min(180, Math.max(1, Math.round(minutes))) * 60;
    }
    return preset * 60;
  }, [mode, customOpen, customMinutes, preset]);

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
    if (phase !== "running") return;
    const tick = () => {
      const started = startedAtRef.current;
      if (started == null) return;
      const next = accumulatedRef.current + (Date.now() - started) / 1000;
      setElapsed(next);
      if (mode === "countdown" && next >= targetSeconds && !finishingRef.current) {
        finishingRef.current = true;
        void completeSession(targetSeconds);
      }
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [phase, mode, targetSeconds]);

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
    if (chime && mode === "countdown") playChime();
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
    finishingRef.current = false;
    setElapsed(0);
    setPhase("idle");
  }

  function startTimer() {
    setStatus("");
    accumulatedRef.current = 0;
    startedAtRef.current = Date.now();
    finishingRef.current = false;
    setElapsed(0);
    setPhase("running");
    const wake = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<unknown> } };
    wake.wakeLock?.request("screen").catch(() => undefined);
  }

  function pauseTimer() {
    if (startedAtRef.current != null) {
      accumulatedRef.current += (Date.now() - startedAtRef.current) / 1000;
      startedAtRef.current = null;
    }
    setElapsed(accumulatedRef.current);
    setPhase("paused");
  }

  function resumeTimer() {
    startedAtRef.current = Date.now();
    setPhase("running");
  }

  async function finishAndSave() {
    const duration = accumulatedRef.current + (startedAtRef.current ? (Date.now() - startedAtRef.current) / 1000 : 0);
    if (duration < 1) return;
    const saved = mode === "countdown" ? Math.min(duration, targetSeconds) : duration;
    await completeSession(saved);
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
          <p className="eyebrow">{displayName}</p>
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
                <button type="button" className="primary" onClick={startTimer}>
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

            <label className="chime">
              <input type="checkbox" checked={chime} onChange={(event) => setChime(event.target.checked)} />
              Gentle chime when a countdown ends
            </label>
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

      {status ? <p className="toast">{status}</p> : null}
    </main>
  );
}
