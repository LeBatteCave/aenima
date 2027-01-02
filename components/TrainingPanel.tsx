"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DeleteButton } from "@/components/DeleteButton";
import { RangeTabs, SectionTabs, type SectionView } from "@/components/HistoryTabs";
import { DaySquares, HabitBars, monthDates, yearDates } from "@/components/HistoryVisuals";
import { IntervalPanel } from "@/components/IntervalPanel";
import { inHistoryRange, localDateFromIso, localDateKey, parseLocalDate, type HistoryRange } from "@/lib/habit-model";
import { formatTotal, formatWhen, messages, type Lang } from "@/lib/i18n";
import { checkHabitToday } from "@/lib/habit-today";
import { formatWeight, kgToUnit, parseWeightInput, roundWeight, type WeightUnit } from "@/lib/units";

type Exercise = {
  id: string;
  name: string;
  sets: number;
  reps: number;
  weightKg: number;
};

type Workout = {
  id: string;
  name: string | null;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number | null;
  exercises: Exercise[];
};

type Weekly = {
  workoutCount: number;
  totalSeconds: number;
};

function timeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function formatClock(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function elapsedFrom(startedAt: string) {
  return Math.max(0, (Date.now() - new Date(startedAt).getTime()) / 1000);
}

export function TrainingPanel({
  lang,
  unit,
  onStatus,
}: {
  lang: Lang;
  unit: WeightUnit;
  onStatus: (message: string) => void;
}) {
  const t = messages(lang);
  const [active, setActive] = useState<Workout | null>(null);
  const [justSaved, setJustSaved] = useState<Workout | null>(null);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [weekly, setWeekly] = useState<Weekly>({ workoutCount: 0, totalSeconds: 0 });
  const [exerciseNames, setExerciseNames] = useState<string[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [sets, setSets] = useState("3");
  const [reps, setReps] = useState("8");
  const [weight, setWeight] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [view, setView] = useState<SectionView>("main");
  const [historyRange, setHistoryRange] = useState<HistoryRange>("week");
  const unitRef = useRef(unit);
  const activeRef = useRef<Workout | null>(null);
  activeRef.current = active;

  const editorWorkout = active ?? justSaved ?? workouts.find((workout) => workout.id === expandedId) ?? null;

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/workouts?tz=${encodeURIComponent(timeZone())}`, { cache: "no-store" });
    if (response.status === 401) {
      window.location.reload();
      return;
    }
    if (!response.ok) throw new Error("load");
    const data = (await response.json()) as {
      active: Workout | null;
      workouts: Workout[];
      weekly: Weekly;
      exerciseNames: string[];
    };
    setActive(data.active);
    setWorkouts(data.workouts);
    setWeekly(data.weekly);
    setExerciseNames(data.exerciseNames);
    setLoadError(false);
    if (data.active) {
      setJustSaved(null);
      setElapsed(elapsedFrom(data.active.startedAt));
    }
  }, []);

  useEffect(() => {
    refresh().catch(() => setLoadError(true));
  }, [refresh]);

  useEffect(() => {
    if (!active) return;
    const tick = () => setElapsed(elapsedFrom(active.startedAt));
    tick();
    const id = window.setInterval(tick, 200);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active]);

  useEffect(() => {
    if (unitRef.current === unit) return;
    const previous = unitRef.current;
    unitRef.current = unit;
    const entered = parseWeightInput(weight);
    if (entered == null) return;
    const kg = previous === "lb" ? entered / 2.2046226218487757 : entered;
    setWeight(String(roundWeight(kgToUnit(kg, unit), 1)));
  }, [unit, weight]);

  function resetForm() {
    setName("");
    setSets("3");
    setReps("8");
    setWeight("");
    setEditingId(null);
  }

  function beginEdit(exercise: Exercise) {
    setEditingId(exercise.id);
    setName(exercise.name);
    setSets(String(exercise.sets));
    setReps(String(exercise.reps));
    setWeight(String(roundWeight(kgToUnit(exercise.weightKg, unit), 1)));
  }

  async function startWorkout() {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/workouts", { method: "POST" });
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (!response.ok) throw new Error("start");
      const data = (await response.json()) as { active: Workout };
      setActive(data.active);
      setJustSaved(null);
      setExpandedId(null);
      setElapsed(elapsedFrom(data.active.startedAt));
      resetForm();
    } catch {
      onStatus(t.saveWorkoutFailed);
    } finally {
      setBusy(false);
    }
  }

  async function stopWorkout() {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/workouts/stop?tz=${encodeURIComponent(timeZone())}`, { method: "POST" });
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (!response.ok) throw new Error("stop");
      const data = (await response.json()) as {
        workout: Workout;
        workouts: Workout[];
        weekly: Weekly;
        exerciseNames: string[];
      };
      setActive(null);
      setJustSaved(data.workout);
      setWorkouts(data.workouts);
      setWeekly(data.weekly);
      setExerciseNames(data.exerciseNames);
      setExpandedId(data.workout.id);
      setElapsed(data.workout.durationSeconds ?? 0);
      await checkHabitToday("training").catch(() => undefined);
      onStatus(t.workoutSaved);
    } catch {
      onStatus(t.saveWorkoutFailed);
    } finally {
      setBusy(false);
    }
  }

  async function saveExercise(event: FormEvent) {
    event.preventDefault();
    if (!editorWorkout || busy) return;
    const entered = parseWeightInput(weight);
    const setCount = Number(sets);
    const repCount = Number(reps);
    if (!name.trim() || entered == null || entered < 0 || !Number.isInteger(setCount) || !Number.isInteger(repCount)) {
      onStatus(t.saveWorkoutFailed);
      return;
    }
    setBusy(true);
    try {
      const payload = { name: name.trim(), sets: setCount, reps: repCount, weight: entered, unit };
      const response = await fetch(
        editingId
          ? `/api/workouts/${editorWorkout.id}/exercises/${editingId}`
          : `/api/workouts/${editorWorkout.id}/exercises`,
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (!response.ok) throw new Error("save");
      const data = (await response.json()) as { workout: Workout; exerciseNames: string[] };
      applyWorkout(data.workout);
      setExerciseNames(data.exerciseNames);
      resetForm();
    } catch {
      onStatus(t.saveWorkoutFailed);
    } finally {
      setBusy(false);
    }
  }

  function applyWorkout(workout: Workout) {
    if (activeRef.current?.id === workout.id) setActive(workout);
    if (justSaved?.id === workout.id) setJustSaved(workout);
    setWorkouts((current) => current.map((item) => (item.id === workout.id ? workout : item)));
  }

  async function removeExercise(workoutId: string, exerciseId: string) {
    const key = `exercise:${exerciseId}`;
    if (pendingDelete !== key) {
      setPendingDelete(key);
      return;
    }
    const response = await fetch(`/api/workouts/${workoutId}/exercises/${exerciseId}`, { method: "DELETE" });
    setPendingDelete(null);
    if (!response.ok) {
      onStatus(t.deleteFailed);
      return;
    }
    const data = (await response.json()) as { workout: Workout; exerciseNames: string[] };
    applyWorkout(data.workout);
    setExerciseNames(data.exerciseNames);
    if (editingId === exerciseId) resetForm();
  }

  async function removeWorkout(id: string) {
    const key = `workout:${id}`;
    if (pendingDelete !== key) {
      setPendingDelete(key);
      return;
    }
    const response = await fetch(`/api/workouts/${id}?tz=${encodeURIComponent(timeZone())}`, { method: "DELETE" });
    setPendingDelete(null);
    if (!response.ok) {
      onStatus(t.deleteFailed);
      return;
    }
    const data = (await response.json()) as { workouts: Workout[]; weekly: Weekly };
    setWorkouts(data.workouts);
    setWeekly(data.weekly);
    if (justSaved?.id === id) setJustSaved(null);
    if (expandedId === id) setExpandedId(null);
  }

  const summary = useMemo(
    () => (workout: Workout) =>
      workout.exercises
        .map((exercise) => `${exercise.name} · ${exercise.sets}×${exercise.reps} · ${formatWeight(exercise.weightKg, unit, lang)}`)
        .join(" · "),
    [lang, unit],
  );

  const visibleWorkouts = workouts.filter((workout) =>
    inHistoryRange(localDateFromIso(workout.endedAt ?? workout.startedAt), historyRange, localDateKey()),
  );

  return (
    <>
      <SectionTabs lang={lang} view={view} onChange={setView} mainLabel={t.training} list />
      {view === "history" ? (
        <>
          <RangeTabs lang={lang} range={historyRange} onChange={setHistoryRange} />
          <section className="panel">
            <h2>{t.history}</h2>
            {historyRange === "week" ? (
              <HabitBars
                rows={[
                  {
                    label: t.training,
                    count: new Set(visibleWorkouts.map((workout) => localDateFromIso(workout.endedAt ?? workout.startedAt))).size,
                    total: 7,
                  },
                ]}
              />
            ) : (
              <DaySquares
                dates={historyRange === "month" ? monthDates(localDateKey()) : yearDates(localDateKey())}
                done={new Set(visibleWorkouts.map((workout) => localDateFromIso(workout.endedAt ?? workout.startedAt)))}
                lang={lang}
                leading={(() => {
                  const first = (historyRange === "month" ? monthDates(localDateKey()) : yearDates(localDateKey()))[0];
                  const weekday = parseLocalDate(first).getDay();
                  return weekday === 0 ? 6 : weekday - 1;
                })()}
              />
            )}
          </section>
        </>
      ) : view === "list" ? (
        <>
          <section className="panel">
            <h2>{t.list}</h2>
            {loadError ? <p className="error">{t.loadTrainingError}</p> : null}
            {workouts.length === 0 ? <p className="empty">{t.noWorkouts}</p> : null}
            <ul className="history">
              {workouts.map((workout) => (
                <li key={workout.id} className="workout-row">
                  <div className="workout-main">
                    <button
                      type="button"
                      className="row-main"
                      onClick={() => {
                        setExpandedId((current) => (current === workout.id ? null : workout.id));
                        if (!active) setJustSaved(null);
                        resetForm();
                      }}
                    >
                      <strong>{workout.name || formatTotal(workout.durationSeconds ?? 0, lang)}</strong>
                      <span>
                        {workout.name ? `${formatTotal(workout.durationSeconds ?? 0, lang)} · ` : ""}
                        {formatWhen(workout.endedAt ?? workout.startedAt, lang)}
                      </span>
                      {workout.exercises.length > 0 ? <em>{summary(workout)}</em> : null}
                    </button>
                    {expandedId === workout.id && editorWorkout?.id !== workout.id ? (
                      <ul className="history nested">
                        {workout.exercises.map((exercise) => (
                          <li key={exercise.id}>
                            {active ? (
                              <div>
                                <strong>{exercise.name}</strong>
                                <span>
                                  {exercise.sets} × {exercise.reps} · {formatWeight(exercise.weightKg, unit, lang)}
                                </span>
                              </div>
                            ) : (
                              <>
                                <button type="button" className="row-main" onClick={() => beginEdit(exercise)}>
                                  <strong>{exercise.name}</strong>
                                  <span>
                                    {exercise.sets} × {exercise.reps} · {formatWeight(exercise.weightKg, unit, lang)}
                                  </span>
                                </button>
                                <DeleteButton
                                  confirming={pendingDelete === `exercise:${exercise.id}`}
                                  confirmLabel={t.confirm}
                                  label={t.deleteExercise}
                                  onClick={() => void removeExercise(workout.id, exercise.id)}
                                />
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  <DeleteButton
                    confirming={pendingDelete === `workout:${workout.id}`}
                    confirmLabel={t.confirm}
                    label={t.deleteWorkout}
                    onClick={() => void removeWorkout(workout.id)}
                  />
                </li>
              ))}
            </ul>
          </section>
          {editorWorkout ? (
            <section className="panel">
              <h2>{t.exercises}</h2>
              {editorWorkout.exercises.length === 0 ? <p className="empty">{t.noExercises}</p> : null}
              <ul className="history">
                {editorWorkout.exercises.map((exercise) => (
                  <li key={exercise.id}>
                    <button type="button" className="row-main" onClick={() => beginEdit(exercise)}>
                      <strong>{exercise.name}</strong>
                      <span>
                        {exercise.sets} × {exercise.reps} · {formatWeight(exercise.weightKg, unit, lang)}
                      </span>
                    </button>
                    <DeleteButton
                      confirming={pendingDelete === `exercise:${exercise.id}`}
                      confirmLabel={t.confirm}
                      label={t.deleteExercise}
                      onClick={() => void removeExercise(editorWorkout.id, exercise.id)}
                    />
                  </li>
                ))}
              </ul>
              <form className="stack-form" onSubmit={(event) => void saveExercise(event)}>
                <label className="wide">
                  {t.exerciseName}
                  <input
                    type="text"
                    list="exercise-names"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={80}
                    required
                  />
                  <datalist id="exercise-names">
                    {exerciseNames.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </label>
                <div className="triple">
                  <label>
                    {t.sets}
                    <input type="number" inputMode="numeric" min={1} max={100} value={sets} onChange={(event) => setSets(event.target.value)} required />
                  </label>
                  <label>
                    {t.reps}
                    <input type="number" inputMode="numeric" min={1} max={1000} value={reps} onChange={(event) => setReps(event.target.value)} required />
                  </label>
                  <label>
                    {t.weightUsed} ({unit})
                    <input
                      type="text"
                      inputMode="decimal"
                      value={weight}
                      onChange={(event) => setWeight(event.target.value)}
                      required
                    />
                  </label>
                </div>
                <button type="submit" className="ghost wide" disabled={busy}>
                  {editingId ? t.saveExercise : t.addExercise}
                </button>
              </form>
            </section>
          ) : null}
        </>
      ) : (
        <>
      <section className="timer-card training-card">
        <div className="clock training-clock">
          <strong>{formatClock(active ? elapsed : justSaved?.durationSeconds ?? 0)}</strong>
          <span>{t.elapsed}</span>
        </div>
        <div className="actions">
          {active ? (
            <button type="button" className="primary" onClick={() => void stopWorkout()} disabled={busy}>
              {t.stop}
            </button>
          ) : (
            <button type="button" className="primary" onClick={() => void startWorkout()} disabled={busy}>
              {t.start}
            </button>
          )}
        </div>
      </section>

      <IntervalPanel lang={lang} onStatus={onStatus} onSessionSaved={() => void refresh().catch(() => setLoadError(true))} />

      {editorWorkout ? (
        <section className="panel">
          <h2>{t.exercises}</h2>
          {editorWorkout.exercises.length === 0 ? <p className="empty">{t.noExercises}</p> : null}
          <ul className="history">
            {editorWorkout.exercises.map((exercise) => (
              <li key={exercise.id}>
                <button type="button" className="row-main" onClick={() => beginEdit(exercise)}>
                  <strong>{exercise.name}</strong>
                  <span>
                    {exercise.sets} × {exercise.reps} · {formatWeight(exercise.weightKg, unit, lang)}
                  </span>
                </button>
                <DeleteButton
                  confirming={pendingDelete === `exercise:${exercise.id}`}
                  confirmLabel={t.confirm}
                  label={t.deleteExercise}
                  onClick={() => void removeExercise(editorWorkout.id, exercise.id)}
                />
              </li>
            ))}
          </ul>
          <form className="stack-form" onSubmit={(event) => void saveExercise(event)}>
            <label className="wide">
              {t.exerciseName}
              <input
                type="text"
                list="exercise-names"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                required
              />
              <datalist id="exercise-names">
                {exerciseNames.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </label>
            <div className="triple">
              <label>
                {t.sets}
                <input type="number" inputMode="numeric" min={1} max={100} value={sets} onChange={(event) => setSets(event.target.value)} required />
              </label>
              <label>
                {t.reps}
                <input type="number" inputMode="numeric" min={1} max={1000} value={reps} onChange={(event) => setReps(event.target.value)} required />
              </label>
              <label>
                {t.weightUsed} ({unit})
                <input
                  type="text"
                  inputMode="decimal"
                  value={weight}
                  onChange={(event) => setWeight(event.target.value)}
                  required
                />
              </label>
            </div>
            <button type="submit" className="ghost wide" disabled={busy}>
              {editingId ? t.saveExercise : t.addExercise}
            </button>
          </form>
        </section>
      ) : null}

      <section className="totals">
        <p className="eyebrow">{t.thisWeek}</p>
        <p className="total">{formatTotal(weekly.totalSeconds, lang)}</p>
        <div className="meta">
          <span>
            {weekly.workoutCount} {weekly.workoutCount === 1 ? t.workout : t.workouts}
          </span>
          <span>{t.trainingTime}</span>
        </div>
      </section>
        </>
      )}
    </>
  );
}
