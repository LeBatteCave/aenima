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
  { name: "", effortSeconds: 0, pauseSeconds: 0, repetitions: 0 },
];

export const DEFAULT_INTERVAL_NAME = "-";

export const HOME_EXERCISES = [
  { key: "bicycle_crunch", en: "Bicycle crunches", fr: "Crunchs vélo" },
  { key: "burpee", en: "Burpees", fr: "Burpees" },
  { key: "crunch", en: "Crunches", fr: "Crunchs" },
  { key: "glute_bridge", en: "Glute bridges", fr: "Ponts fessiers" },
  { key: "high_knees", en: "High knees", fr: "Montées de genoux" },
  { key: "jump_squat", en: "Jump squats", fr: "Squats sautés" },
  { key: "jumping_jack", en: "Jumping jacks", fr: "Jumping jacks" },
  { key: "lunge", en: "Lunges", fr: "Fentes" },
  { key: "mountain_climber", en: "Mountain climbers", fr: "Grimpeurs" },
  { key: "plank", en: "Plank", fr: "Planche" },
  { key: "push_up", en: "Push-ups", fr: "Pompes" },
  { key: "reverse_lunge", en: "Reverse lunges", fr: "Fentes arrière" },
  { key: "side_plank", en: "Side plank", fr: "Planche latérale" },
  { key: "sit_up", en: "Sit-ups", fr: "Redressements assis" },
  { key: "squat", en: "Squats", fr: "Squats" },
  { key: "superman", en: "Supermans", fr: "Supermans" },
  { key: "wall_sit", en: "Wall sit", fr: "Chaise" },
] as const;

export function findHomeExercise(name: string) {
  return HOME_EXERCISES.find((item) => item.key === name || item.en === name || item.fr === name) ?? null;
}

export function homeExerciseLabel(name: string, lang: "en" | "fr"): string {
  const match = findHomeExercise(name);
  return match ? match[lang] : name;
}

export function homeExerciseValue(name: string): string {
  return findHomeExercise(name)?.key ?? name;
}

export function homeExercisesFor(lang: "en" | "fr") {
  return [...HOME_EXERCISES].sort((left, right) => left[lang].localeCompare(right[lang], lang));
}
