"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DeleteButton } from "@/components/DeleteButton";
import { WheelColumn } from "@/components/WheelColumn";
import { playIntervalBell, playIntervalFinish, unlockChimeAudio } from "@/lib/chime";
import { messages, type Lang } from "@/lib/i18n";
import { buildIntervalTimeline, intervalTotalMs, locateIntervalPhase } from "@/lib/interval-clock";
import {
  DEFAULT_INTERVAL_BLOCKS,
  DEFAULT_INTERVAL_NAME,
  homeExerciseLabel,
  homeExerciseValue,
  homeExercisesFor,
  type IntervalBlock,
  type IntervalWorkout,
} from "@/lib/interval-model";
import { checkHabitToday } from "@/lib/habit-today";

type Prefs = {
  lastWorkoutId: string | null;
  lastSettings: { name: string; blocks: IntervalBlock[] } | null;
};

type PhaseState = "idle" | "running" | "paused";

type WakeLockSentinel = { release: () => Promise<void> };

function timeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function splitSeconds(total: number) {
  const safe = Math.max(0, Math.floor(total));
  return { minutes: Math.floor(safe / 60), seconds: safe % 60 };
}

function joinSeconds(minutes: number, seconds: number) {
  return minutes * 60 + seconds;
}

function formatRemain(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function cloneBlocks(blocks: IntervalBlock[]): IntervalBlock[] {
  return blocks.map((block) => ({ ...block }));
}

export function IntervalPanel({
  lang,
  onStatus,
  onSessionSaved,
  section = "training",
}: {
  lang: Lang;
  onStatus: (message: string) => void;
  onSessionSaved: () => void;
  section?: "training" | "yoga";
}) {
  const t = messages(lang);
  const [workouts, setWorkouts] = useState<IntervalWorkout[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [name, setName] = useState(DEFAULT_INTERVAL_NAME);
  const [blocks, setBlocks] = useState<IntervalBlock[]>(cloneBlocks(DEFAULT_INTERVAL_BLOCKS));
  const [blockIndex, setBlockIndex] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [phase, setPhase] = useState<PhaseState>("idle");
  const [remainingMs, setRemainingMs] = useState(DEFAULT_INTERVAL_BLOCKS[0].effortSeconds * 1000);
  const [phaseKind, setPhaseKind] = useState<"effort" | "pause">("effort");
  const [repLabel, setRepLabel] = useState("1/10");
  const [phaseName, setPhaseName] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [ready, setReady] = useState(false);
  const dirtyRef = useRef(false);
  const phaseRef = useRef<PhaseState>("idle");
  const blocksRef = useRef(blocks);
  const nameRef = useRef(name);
  const startedAtRef = useRef(0);
  const pausedMsRef = useRef(0);
  const pauseStartedRef = useRef<number | null>(null);
  const announcedRef = useRef(0);
  const finishingRef = useRef(false);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const fallbackVideoRef = useRef<HTMLVideoElement | null>(null);
  phaseRef.current = phase;
  blocksRef.current = blocks;
  nameRef.current = name;

  const currentBlock = blocks[blockIndex] ?? blocks[0] ?? DEFAULT_INTERVAL_BLOCKS[0];
  const effort = splitSeconds(currentBlock.effortSeconds);
  const pause = splitSeconds(currentBlock.pauseSeconds);
  const timeline = useMemo(() => buildIntervalTimeline(blocks), [blocks]);

  const persistPrefs = useCallback(async (nextId: string | null, nextName: string, nextBlocks: IntervalBlock[]) => {
    await fetch(`/api/intervals/prefs?kind=${section}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        lastWorkoutId: nextId,
        lastSettings: { name: nextName, blocks: nextBlocks },
      }),
    }).catch(() => undefined);
  }, [section]);

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/intervals?kind=${section}`, { cache: "no-store" });
    if (response.status === 401) {
      window.location.reload();
      return;
    }
    if (!response.ok) throw new Error("load");
    const data = (await response.json()) as { workouts: IntervalWorkout[]; prefs: Prefs };
    setWorkouts(data.workouts);
    if (!dirtyRef.current) {
      const selected = data.workouts.find((workout) => workout.id === data.prefs.lastWorkoutId) ?? null;
      if (selected) {
        setSelectedId(selected.id);
        setName(selected.name);
        setBlocks(cloneBlocks(selected.blocks.length ? selected.blocks : DEFAULT_INTERVAL_BLOCKS));
        setBlockIndex(0);
      } else if (data.prefs.lastSettings?.blocks.length) {
        setSelectedId(null);
        setName(data.prefs.lastSettings.name || DEFAULT_INTERVAL_NAME);
        setBlocks(cloneBlocks(data.prefs.lastSettings.blocks));
        setBlockIndex(0);
      }
    }
    setLoadError(false);
    setReady(true);
  }, [section]);

  useEffect(() => {
    refresh().catch(() => {
      setLoadError(true);
      setReady(true);
    });
  }, [refresh]);

  const releaseWakeLock = useCallback(async () => {
    const lock = wakeLockRef.current;
    wakeLockRef.current = null;
    if (lock) await lock.release().catch(() => undefined);
    const video = fallbackVideoRef.current;
    if (video) {
      video.pause();
      video.remove();
      fallbackVideoRef.current = null;
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    const wake = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinel> } };
    if (wake.wakeLock && document.visibilityState === "visible") {
      try {
        wakeLockRef.current = await wake.wakeLock.request("screen");
        return;
      } catch {
        wakeLockRef.current = null;
      }
    }
    if (fallbackVideoRef.current) return;
    const video = document.createElement("video");
    video.setAttribute("playsinline", "true");
    video.setAttribute("webkit-playsinline", "true");
    video.muted = true;
    video.loop = true;
    video.src =
      "data:video/mp4;base64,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";
    video.style.display = "none";
    document.body.appendChild(video);
    fallbackVideoRef.current = video;
    await video.play().catch(() => undefined);
  }, []);

  const elapsedMs = useCallback(() => {
    if (!startedAtRef.current) return 0;
    const pausedExtra = pauseStartedRef.current ? Date.now() - pauseStartedRef.current : 0;
    return Math.max(0, Date.now() - startedAtRef.current - pausedMsRef.current - pausedExtra);
  }, []);

  const finishSession = useCallback(
    async (completed: boolean) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      const durationSeconds = Math.max(1, Math.round(elapsedMs() / 1000));
      setPhase("idle");
      phaseRef.current = "idle";
      void releaseWakeLock();
      if (completed) {
        void playIntervalBell();
        window.setTimeout(() => void playIntervalFinish(), 480);
      }
      try {
        const response = await fetch(`/api/intervals/complete?tz=${encodeURIComponent(timeZone())}&kind=${section}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: nameRef.current.trim() || t.quickStart, durationSeconds }),
        });
        if (response.status === 401) {
          window.location.reload();
          return;
        }
        if (!response.ok) throw new Error("save");
        onStatus(t.intervalSessionSaved);
        await checkHabitToday(section === "yoga" ? "yoga" : "training").catch(() => undefined);
        onSessionSaved();
      } catch {
        onStatus(t.intervalSaveFailed);
      }
    },
    [elapsedMs, onSessionSaved, onStatus, releaseWakeLock, section, t.intervalSaveFailed, t.intervalSessionSaved, t.quickStart],
  );

  const syncDisplay = useCallback(() => {
    if (phaseRef.current === "idle") return;
    const phases = buildIntervalTimeline(blocksRef.current);
    const located = locateIntervalPhase(phases, elapsedMs());
    if (located.done) {
      void finishSession(true);
      return;
    }
    if (located.index > announcedRef.current) {
      announcedRef.current = located.index;
      void playIntervalBell();
    }
    if (located.phase) {
      setPhaseKind(located.phase.kind);
      setRemainingMs(located.remainingMs);
      setRepLabel(`${located.phase.repetition}/${located.phase.repetitions}`);
      setPhaseName(located.phase.name);
    }
  }, [elapsedMs, finishSession]);

  useEffect(() => {
    if (phase === "idle") return;
    if (phase === "running") syncDisplay();
    const id = phase === "running" ? window.setInterval(syncDisplay, 200) : null;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (phaseRef.current === "running") syncDisplay();
      if (phaseRef.current !== "idle") void requestWakeLock();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      if (id != null) window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [phase, requestWakeLock, syncDisplay]);

  function updateBlock(patch: Partial<IntervalBlock>) {
    dirtyRef.current = true;
    setBlocks((current) => current.map((block, index) => (index === blockIndex ? { ...block, ...patch } : block)));
  }

  function selectWorkout(workout: IntervalWorkout) {
    dirtyRef.current = true;
    setSelectedId(workout.id);
    setName(workout.name);
    setBlocks(cloneBlocks(workout.blocks.length ? workout.blocks : DEFAULT_INTERVAL_BLOCKS));
    setBlockIndex(0);
    void persistPrefs(workout.id, workout.name, workout.blocks);
  }

  async function saveWorkout() {
    const payload = { name: name.trim(), blocks };
    if (!payload.name || payload.blocks.some((block) => block.effortSeconds < 1)) {
      onStatus(t.intervalSaveFailed);
      return;
    }
    const response = await fetch(selectedId ? `/api/intervals/${selectedId}?kind=${section}` : `/api/intervals?kind=${section}`, {
      method: selectedId ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (response.status === 401) {
      window.location.reload();
      return;
    }
    if (!response.ok) {
      onStatus(t.intervalSaveFailed);
      return;
    }
    const data = (await response.json()) as { workout: IntervalWorkout; workouts: IntervalWorkout[] };
    setWorkouts(data.workouts);
    setSelectedId(data.workout.id);
    void persistPrefs(data.workout.id, data.workout.name, data.workout.blocks);
    onStatus(t.intervalSaved);
  }

  async function removeWorkout(id: string) {
    if (pendingDelete !== id) {
      setPendingDelete(id);
      return;
    }
    const response = await fetch(`/api/intervals/${id}?kind=${section}`, { method: "DELETE" });
    setPendingDelete(null);
    if (!response.ok) {
      onStatus(t.deleteFailed);
      return;
    }
    const data = (await response.json()) as { workouts: IntervalWorkout[] };
    setWorkouts(data.workouts);
    if (selectedId === id) {
      setSelectedId(null);
      void persistPrefs(null, name, blocks);
    }
  }

  async function startSession(quick: boolean) {
    const nextBlocks = quick && blocks.length === 0 ? cloneBlocks(DEFAULT_INTERVAL_BLOCKS) : blocks;
    if (nextBlocks.some((block) => block.effortSeconds < 1) || nextBlocks.length === 0) {
      onStatus(t.intervalSaveFailed);
      return;
    }
    void unlockChimeAudio();
    setBlocks(nextBlocks);
    blocksRef.current = nextBlocks;
    void persistPrefs(quick ? selectedId : selectedId, name, nextBlocks);
    finishingRef.current = false;
    announcedRef.current = 0;
    pausedMsRef.current = 0;
    pauseStartedRef.current = null;
    startedAtRef.current = Date.now();
    const first = buildIntervalTimeline(nextBlocks)[0];
    setPhaseKind("effort");
    setRemainingMs(first?.durationMs ?? 0);
    setRepLabel(first ? `${first.repetition}/${first.repetitions}` : "1/1");
    setPhaseName(first?.name ?? "");
    setPhase("running");
    phaseRef.current = "running";
    void requestWakeLock();
  }

  function pauseSession() {
    if (phaseRef.current !== "running") return;
    pauseStartedRef.current = Date.now();
    setPhase("paused");
    phaseRef.current = "paused";
  }

  function resumeSession() {
    if (phaseRef.current !== "paused" || pauseStartedRef.current == null) return;
    void unlockChimeAudio();
    pausedMsRef.current += Date.now() - pauseStartedRef.current;
    pauseStartedRef.current = null;
    setPhase("running");
    phaseRef.current = "running";
    void requestWakeLock();
  }

  function stopSession() {
    if (phaseRef.current === "idle") return;
    void finishSession(false);
  }

  const running = phase === "running" || phase === "paused";
  const totalLabel = formatRemain(intervalTotalMs(timeline));

  if (!ready) {
    return (
      <section className="panel interval-panel">
        <p className="eyebrow">{t.intervalTimer}</p>
        <h2>{t.intervalTimer}</h2>
      </section>
    );
  }

  if (running) {
    return (
      <section className={`timer-card interval-run ${phaseKind === "pause" ? "pause" : "effort"}`}>
        <p className="eyebrow">{homeExerciseLabel(phaseName, lang, section) || name || t.intervalTimer}</p>
        <p className="interval-phase">{phaseKind === "pause" ? t.pausePhase : t.effort}</p>
        <p className="interval-remain">{formatRemain(remainingMs)}</p>
        <p className="interval-rep">{repLabel}</p>
        <div className="actions">
          {phase === "running" ? (
            <button type="button" className="ghost" onClick={pauseSession}>
              {t.pause}
            </button>
          ) : (
            <button type="button" className="primary" onClick={resumeSession}>
              {t.resume}
            </button>
          )}
          <button type="button" className="ghost" onClick={stopSession}>
            {t.stop}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="panel interval-panel" data-ready="true">
      <p className="eyebrow">{t.intervalTimer}</p>
      <h2>{t.intervalTimer}</h2>
      {loadError ? <p className="error">{t.intervalSaveFailed}</p> : null}
      {workouts.length === 0 ? <p className="empty">{t.noIntervalWorkouts}</p> : null}
      <ul className="history">
        {workouts.map((workout) => (
          <li key={workout.id}>
            <button type="button" className="row-main" onClick={() => selectWorkout(workout)}>
              <strong>{workout.name}</strong>
              <span>
                {workout.blocks.length} {lang === "fr" ? (workout.blocks.length === 1 ? "bloc" : "blocs") : workout.blocks.length === 1 ? "block" : "blocks"}
              </span>
            </button>
            <DeleteButton
              confirming={pendingDelete === workout.id}
              confirmLabel={t.confirm}
              label={t.deleteIntervalWorkout}
              onClick={() => void removeWorkout(workout.id)}
            />
          </li>
        ))}
      </ul>

      <label className="wide">
        {t.intervalWorkoutName}
        <input
          type="text"
          value={name}
          maxLength={80}
          onChange={(event) => {
            dirtyRef.current = true;
            setName(event.target.value);
          }}
        />
      </label>

      <div className="interval-blocks" role="tablist" aria-label={t.block}>
        {blocks.map((block, index) => (
          <button
            key={`${block.name}-${index}`}
            type="button"
            className={index === blockIndex ? "chip selected" : "chip"}
            onClick={() => setBlockIndex(index)}
          >
            {homeExerciseLabel(block.name, lang, section) || `${t.block} ${index + 1}`}
          </button>
        ))}
        <button
          type="button"
          className="chip"
          onClick={() => {
            dirtyRef.current = true;
            setBlocks((current) => [...current, { name: "", effortSeconds: 0, pauseSeconds: 0, repetitions: 0 }]);
            setBlockIndex(blocks.length);
            setSelectedId(null);
          }}
        >
          {t.addBlock}
        </button>
      </div>

      <label className="wide">
        {t.optionalExercise}
        <select
          className="interval-exercise-select"
          value={homeExerciseValue(currentBlock.name, section)}
          onChange={(event) => updateBlock({ name: event.target.value })}
        >
          <option value="">-</option>
          {currentBlock.name && !homeExercisesFor(lang, section).some((item) => item.key === homeExerciseValue(currentBlock.name, section)) ? (
            <option value={currentBlock.name}>{currentBlock.name}</option>
          ) : null}
          {homeExercisesFor(lang, section).map((item) => (
            <option key={item.key} value={item.key}>
              {item[lang]}
            </option>
          ))}
        </select>
      </label>

      <div className="interval-wheels">
        <div>
          <p>{t.effort}</p>
          <div className="wheels">
            <WheelColumn
              min={0}
              max={59}
              value={effort.minutes}
              onChange={(minutes) => updateBlock({ effortSeconds: Math.max(1, joinSeconds(minutes, effort.seconds)) })}
              label={t.minutes}
              ariaLabel={t.effortMinutesWheel}
            />
            <WheelColumn
              min={0}
              max={59}
              value={effort.seconds}
              onChange={(seconds) => updateBlock({ effortSeconds: Math.max(1, joinSeconds(effort.minutes, seconds)) })}
              label={t.seconds}
              ariaLabel={t.effortSecondsWheel}
            />
          </div>
        </div>
        <div>
          <p>{t.pausePhase}</p>
          <div className="wheels">
            <WheelColumn
              min={0}
              max={59}
              value={pause.minutes}
              onChange={(minutes) => updateBlock({ pauseSeconds: joinSeconds(minutes, pause.seconds) })}
              label={t.minutes}
              ariaLabel={t.pauseMinutesWheel}
            />
            <WheelColumn
              min={0}
              max={59}
              value={pause.seconds}
              onChange={(seconds) => updateBlock({ pauseSeconds: joinSeconds(pause.minutes, seconds) })}
              label={t.seconds}
              ariaLabel={t.pauseSecondsWheel}
            />
          </div>
        </div>
        <div>
          <p>{t.repetitions}</p>
          <div className="wheels">
            <WheelColumn
              min={0}
              max={99}
              value={Math.min(99, Math.max(0, currentBlock.repetitions))}
              onChange={(repetitions) => updateBlock({ repetitions })}
              label={t.repetitions}
              ariaLabel={t.repetitionsWheel}
            />
          </div>
        </div>
      </div>

      {blocks.length > 1 ? (
        <button
          type="button"
          className="ghost"
          aria-label={t.removeBlock}
          onClick={() => {
            dirtyRef.current = true;
            setBlocks((current) => current.filter((_, index) => index !== blockIndex));
            setBlockIndex((current) => Math.max(0, current - 1));
            setSelectedId(null);
          }}
        >
          −
        </button>
      ) : null}

      <p className="meta">{totalLabel}</p>
      <div className="actions">
        <button type="button" className="primary" onClick={() => void startSession(false)}>
          {t.start}
        </button>
        <button type="button" className="ghost" onClick={() => void startSession(true)}>
          {t.quickStart}
        </button>
        <button type="button" className="ghost" onClick={() => void saveWorkout()}>
          {selectedId ? t.editIntervalWorkout : t.saveIntervalWorkout}
        </button>
        <button
          type="button"
          className="ghost"
          onClick={() => {
            dirtyRef.current = true;
            setSelectedId(null);
            setName(DEFAULT_INTERVAL_NAME);
            setBlocks(cloneBlocks(DEFAULT_INTERVAL_BLOCKS));
            setBlockIndex(0);
          }}
        >
          {t.newIntervalWorkout}
        </button>
      </div>
    </section>
  );
}
