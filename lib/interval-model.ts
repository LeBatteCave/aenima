export type IntervalBlock = {
  name: string;
  effortSeconds: number;
  pauseSeconds: number;
  repetitions: number;
};

export type IntervalWorkout = {
  id: string;
  name: string;
  blocks: IntervalBlock[];
};

export const DEFAULT_INTERVAL_BLOCKS: IntervalBlock[] = [
  { name: "", effortSeconds: 30, pauseSeconds: 15, repetitions: 10 },
];
