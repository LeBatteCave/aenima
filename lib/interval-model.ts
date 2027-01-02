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

export const YOGA_EXERCISES = [
  { key: "bridge", en: "Bridge", fr: "Pont" },
  { key: "butterfly", en: "Butterfly", fr: "Papillon" },
  { key: "cat_cow", en: "Cat-cow", fr: "Chat-vache" },
  { key: "chest_stretch", en: "Chest stretch", fr: "Étirement de la poitrine" },
  { key: "childs_pose", en: "Child's pose", fr: "Posture de l’enfant" },
  { key: "cobra", en: "Cobra", fr: "Cobra" },
  { key: "corpse_pose", en: "Corpse pose", fr: "Posture du cadavre" },
  { key: "downward_dog", en: "Downward dog", fr: "Chien tête en bas" },
  { key: "forward_fold", en: "Forward fold", fr: "Flexion avant" },
  { key: "hamstring_stretch", en: "Hamstring stretch", fr: "Étirement des ischio-jambiers" },
  { key: "happy_baby", en: "Happy baby", fr: "Bébé heureux" },
  { key: "hip_flexor_stretch", en: "Hip flexor stretch", fr: "Étirement des fléchisseurs de hanche" },
  { key: "legs_up_wall", en: "Legs up the wall", fr: "Jambes au mur" },
  { key: "low_lunge", en: "Low lunge", fr: "Fente basse" },
  { key: "mountain_pose", en: "Mountain pose", fr: "Posture de la montagne" },
  { key: "neck_stretch", en: "Neck stretch", fr: "Étirement du cou" },
  { key: "pigeon", en: "Pigeon", fr: "Pigeon" },
  { key: "quad_stretch", en: "Quad stretch", fr: "Étirement des quadriceps" },
  { key: "seated_twist", en: "Seated twist", fr: "Torsion assise" },
  { key: "shoulder_stretch", en: "Shoulder stretch", fr: "Étirement des épaules" },
  { key: "sphinx", en: "Sphinx", fr: "Sphinx" },
  { key: "tree", en: "Tree", fr: "Arbre" },
  { key: "triangle", en: "Triangle", fr: "Triangle" },
  { key: "warrior_one", en: "Warrior I", fr: "Guerrier I" },
  { key: "warrior_two", en: "Warrior II", fr: "Guerrier II" },
] as const;

type ExerciseChoice = { key: string; en: string; fr: string };

function exerciseCatalog(section: "training" | "yoga" = "training"): readonly ExerciseChoice[] {
  return section === "yoga" ? YOGA_EXERCISES : HOME_EXERCISES;
}

export function findHomeExercise(name: string, section: "training" | "yoga" = "training") {
  return exerciseCatalog(section).find((item) => item.key === name || item.en === name || item.fr === name) ?? null;
}

export function homeExerciseLabel(name: string, lang: "en" | "fr", section: "training" | "yoga" = "training"): string {
  const match = findHomeExercise(name, section) ?? findHomeExercise(name, section === "yoga" ? "training" : "yoga");
  return match ? match[lang] : name;
}

export function homeExerciseValue(name: string, section: "training" | "yoga" = "training"): string {
  return findHomeExercise(name, section)?.key ?? name;
}

export function homeExercisesFor(lang: "en" | "fr", section: "training" | "yoga" = "training") {
  return [...exerciseCatalog(section)].sort((left, right) => left[lang].localeCompare(right[lang], lang));
}
