import type { IntervalBlock } from "./interval-model";

export type IntervalPhase = {
  kind: "effort" | "pause";
  blockIndex: number;
  repetition: number;
  repetitions: number;
  name: string;
  durationMs: number;
};

export function buildIntervalTimeline(blocks: IntervalBlock[]): IntervalPhase[] {
  const phases: IntervalPhase[] = [];
  blocks.forEach((block, blockIndex) => {
    for (let repetition = 1; repetition <= block.repetitions; repetition += 1) {
      phases.push({
        kind: "effort",
        blockIndex,
        repetition,
        repetitions: block.repetitions,
        name: block.name,
        durationMs: block.effortSeconds * 1000,
      });
      const lastEffort = blockIndex === blocks.length - 1 && repetition === block.repetitions;
      if (!lastEffort && block.pauseSeconds > 0) {
        phases.push({
          kind: "pause",
          blockIndex,
          repetition,
          repetitions: block.repetitions,
          name: block.name,
          durationMs: block.pauseSeconds * 1000,
        });
      }
    }
  });
  return phases;
}

export function locateIntervalPhase(phases: IntervalPhase[], elapsedMs: number) {
  let cursor = 0;
  for (let index = 0; index < phases.length; index += 1) {
    const phase = phases[index];
    const end = cursor + phase.durationMs;
    if (elapsedMs < end) {
      return {
        done: false,
        index,
        phase,
        remainingMs: Math.max(0, end - elapsedMs),
      };
    }
    cursor = end;
  }
  return {
    done: true,
    index: phases.length,
    phase: phases[phases.length - 1] ?? null,
    remainingMs: 0,
  };
}

export function intervalTotalMs(phases: IntervalPhase[]): number {
  return phases.reduce((sum, phase) => sum + phase.durationMs, 0);
}
