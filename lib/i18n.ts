export type Lang = "en" | "fr";

export const LANG_STORAGE_KEY = "aenima_lang";
export const LANG_COOKIE = "aenima_lang";

export type Messages = {
  history: string;
  training: string;
  yogaStretch: string;
  account: string;
  menu: string;
  meditation: string;
  hours: string;
  minutes: string;
  hoursWheel: string;
  minutesWheel: string;
  stopwatch: string;
  start: string;
  pause: string;
  resume: string;
  finishSave: string;
  reset: string;
  remaining: string;
  elapsed: string;
  saving: string;
  meditationOptions: string;
  beforeYouBegin: string;
  quoteTitle: string;
  ready: string;
  cancel: string;
  optional: string;
  sinceYouStarted: string;
  session: string;
  sessions: string;
  started: string;
  noStartDate: string;
  streak: string;
  allUsers: string;
  communityTotal: string;
  meditator: string;
  meditators: string;
  noSessions: string;
  confirm: string;
  deleteSession: string;
  deleteWorkout: string;
  deleteExercise: string;
  deleteWeight: string;
  close: string;
  inviteCode: string;
  loading: string;
  copy: string;
  regenerateInvite: string;
  currentPassword: string;
  newPassword: string;
  changePassword: string;
  signOut: string;
  signOutAll: string;
  confirmSignOutAll: string;
  language: string;
  english: string;
  french: string;
  unit: string;
  pounds: string;
  kilograms: string;
  stop: string;
  exercises: string;
  exerciseName: string;
  sets: string;
  reps: string;
  weightUsed: string;
  addExercise: string;
  saveExercise: string;
  editExercise: string;
  noExercises: string;
  noWorkouts: string;
  thisWeek: string;
  workout: string;
  workouts: string;
  trainingTime: string;
  yogaTime: string;
  workoutSaved: string;
  loadTrainingError: string;
  saveWorkoutFailed: string;
  intervalTimer: string;
  intervalWorkoutName: string;
  newIntervalWorkout: string;
  saveIntervalWorkout: string;
  editIntervalWorkout: string;
  deleteIntervalWorkout: string;
  noIntervalWorkouts: string;
  freeSession: string;
  freeSessionHint: string;
  addBlock: string;
  removeBlock: string;
  block: string;
  effort: string;
  pausePhase: string;
  repetitions: string;
  seconds: string;
  secondsWheel: string;
  effortMinutesWheel: string;
  effortSecondsWheel: string;
  pauseMinutesWheel: string;
  pauseSecondsWheel: string;
  repetitionsWheel: string;
  intervalSaved: string;
  intervalSaveFailed: string;
  intervalSessionSaved: string;
  optionalExercise: string;
  weightTrend: string;
  noWeights: string;
  saveWeightFailed: string;
  unitSaveFailed: string;
  signIn: string;
  joinWithInvite: string;
  signInLede: string;
  joinLede: string;
  username: string;
  displayName: string;
  password: string;
  createAccount: string;
  pleaseWait: string;
  loadLogError: string;
  sessionSaved: string;
  saveFailed: string;
  signOutFailed: string;
  deleteFailed: string;
  inviteCopied: string;
  inviteRegenerateFailed: string;
  inviteRegenerated: string;
  passwordUpdateFailed: string;
  passwordUpdated: string;
  languageSaveFailed: string;
  couldNotContinue: string;
  couldNotContinueRetry: string;
  invalidInvite: string;
  usernameRules: string;
  passwordRules: string;
  displayNameLong: string;
  usernameTaken: string;
  currentPasswordWrong: string;
  badCredentials: string;
  tooManyAttempts: string;
  forbidden: string;
  invalidRequest: string;
  appDescription: string;
  habits: string;
  habitTracker: string;
  week: string;
  month: string;
  year: string;
  previousMonth: string;
  nextMonth: string;
  previousYear: string;
  nextYear: string;
  addRow: string;
  removeRow: string;
  habitChoice: string;
  noHabitRows: string;
  noHabitChecks: string;
  habitSaveFailed: string;
  habitLoadFailed: string;
  list: string;
  settings: string;
  deleteAllHistory: string;
  confirmDeleteAllHistory: string;
  historyDeleted: string;
  historyDeleteFailed: string;
  contactUs: string;
  whatsNew: string;
  suggestions: string;
  review: string;
  messages: string;
  stars: string;
  send: string;
  sentThanks: string;
  noMessages: string;
  contactSendFailed: string;
  contactLoadFailed: string;
  whyAenima: string;
  whyAenimaParagraphs: string[];
  habitNames: {
    weight: string;
    cold_bath: string;
    meditation: string;
    training: string;
    shake: string;
    yoga: string;
    red_light: string;
    laughter: string;
    reading: string;
    supplements: string;
    sun: string;
    hydration: string;
    walk: string;
    treadmill: string;
    bike: string;
  };
};

const en: Messages = {
  history: "History",
  training: "Training",
  yogaStretch: "Yoga / Stretch",
  account: "Account",
  menu: "Menu",
  meditation: "Meditation",
  hours: "h",
  minutes: "min",
  hoursWheel: "Hours",
  minutesWheel: "Minutes",
  stopwatch: "Stopwatch",
  start: "Start",
  pause: "Pause",
  resume: "Resume",
  finishSave: "Finish & Save",
  reset: "Reset",
  remaining: "remaining",
  elapsed: "elapsed",
  saving: "Saving…",
  meditationOptions: "Meditation duration",
  beforeYouBegin: "Before you begin",
  quoteTitle: "A thought for this sit",
  ready: "I’m ready!",
  cancel: "Cancel",
  optional: "Optional",
  sinceYouStarted: "Since you started",
  session: "session",
  sessions: "sessions",
  started: "Started",
  noStartDate: "No start date yet",
  streak: "Streak",
  allUsers: "All users",
  communityTotal: "Community total",
  meditator: "meditator",
  meditators: "meditators",
  noSessions: "No sessions yet.",
  confirm: "Confirm",
  deleteSession: "Delete session",
  deleteWorkout: "Delete workout",
  deleteExercise: "Delete exercise",
  deleteWeight: "Delete entry",
  close: "Close",
  inviteCode: "Invite code",
  loading: "Loading…",
  copy: "Copy",
  regenerateInvite: "Regenerate invite code",
  currentPassword: "Current password",
  newPassword: "New password",
  changePassword: "Change password",
  signOut: "Sign out",
  signOutAll: "Sign out all devices",
  confirmSignOutAll: "Confirm sign out all devices",
  language: "Language",
  english: "English",
  french: "Français",
  unit: "Unit",
  pounds: "lb",
  kilograms: "kg",
  stop: "Stop",
  exercises: "Exercises",
  exerciseName: "Exercise name",
  sets: "Sets",
  reps: "Reps",
  weightUsed: "Weight used",
  addExercise: "Add exercise",
  saveExercise: "Save exercise",
  editExercise: "Edit exercise",
  noExercises: "No exercises yet.",
  noWorkouts: "No workouts yet.",
  thisWeek: "This week",
  workout: "workout",
  workouts: "workouts",
  trainingTime: "training time",
  yogaTime: "yoga / stretch time",
  workoutSaved: "Workout saved.",
  loadTrainingError: "Could not load your workouts.",
  saveWorkoutFailed: "Could not save the workout.",
  intervalTimer: "Interval timer",
  intervalWorkoutName: "Workout name",
  newIntervalWorkout: "New workout",
  saveIntervalWorkout: "Save workout",
  editIntervalWorkout: "Edit workout",
  deleteIntervalWorkout: "Delete interval workout",
  noIntervalWorkouts: "No saved interval workouts yet.",
  freeSession: "Free session",
  freeSessionHint: "No program, just track your time",
  addBlock: "Add block",
  removeBlock: "Remove block",
  block: "Block",
  effort: "Effort",
  pausePhase: "Pause",
  repetitions: "Repetitions",
  seconds: "s",
  secondsWheel: "Seconds",
  effortMinutesWheel: "Effort minutes",
  effortSecondsWheel: "Effort seconds",
  pauseMinutesWheel: "Pause minutes",
  pauseSecondsWheel: "Pause seconds",
  repetitionsWheel: "Repetitions",
  intervalSaved: "Interval workout saved.",
  intervalSaveFailed: "Could not save the interval workout.",
  intervalSessionSaved: "Interval session saved.",
  optionalExercise: "Exercise name (optional)",
  weightTrend: "Weight trend",
  noWeights: "No weight entries yet.",
  saveWeightFailed: "Could not save that weight.",
  unitSaveFailed: "Could not save the unit.",
  signIn: "Sign in",
  joinWithInvite: "Join with invite code",
  signInLede: "Sign in to your private meditation log.",
  joinLede: "Join with an invite code from the owner.",
  username: "Username",
  displayName: "Display name",
  password: "Password",
  createAccount: "Create account",
  pleaseWait: "Please wait…",
  loadLogError: "Could not load your log.",
  sessionSaved: "Session saved.",
  saveFailed: "Could not save. Try Finish & Save again.",
  signOutFailed: "Could not sign out.",
  deleteFailed: "Could not delete that session.",
  inviteCopied: "Invite code copied.",
  inviteRegenerateFailed: "Could not regenerate the invite code.",
  inviteRegenerated: "Invite code regenerated.",
  passwordUpdateFailed: "Could not update password.",
  passwordUpdated: "Password updated. Other devices were signed out.",
  languageSaveFailed: "Could not save the language.",
  couldNotContinue: "Could not continue.",
  couldNotContinueRetry: "Could not continue. Try again.",
  invalidInvite: "Invalid invite code",
  usernameRules: "Use 3 to 32 letters, numbers, spaces, or underscores.",
  passwordRules: "Password must be 8 to 128 characters.",
  displayNameLong: "Display name is too long.",
  usernameTaken: "That username is taken.",
  currentPasswordWrong: "Current password is incorrect.",
  badCredentials: "Incorrect username or password",
  tooManyAttempts: "Too many attempts. Try again later.",
  forbidden: "Forbidden",
  invalidRequest: "Invalid request",
  appDescription: "A quiet meditation timer and session log.",
  habits: "Habits",
  habitTracker: "Habit tracker",
  week: "Week",
  month: "Month",
  year: "Year",
  previousMonth: "Previous month",
  nextMonth: "Next month",
  previousYear: "Previous year",
  nextYear: "Next year",
  addRow: "Add a row",
  removeRow: "Remove",
  habitChoice: "Habit",
  noHabitRows: "No habit rows yet.",
  noHabitChecks: "No checks in this period.",
  habitSaveFailed: "Could not save the habit.",
  habitLoadFailed: "Could not load the habit tracker.",
  list: "List",
  settings: "Settings",
  deleteAllHistory: "Delete all history",
  confirmDeleteAllHistory: "Confirm delete all history",
  historyDeleted: "History deleted.",
  historyDeleteFailed: "Could not delete history.",
  contactUs: "Contact us",
  whatsNew: "What's new",
  suggestions: "Suggestions",
  review: "Review",
  messages: "Messages",
  stars: "Stars",
  send: "Send",
  sentThanks: "Sent, thank you",
  noMessages: "No messages yet.",
  contactSendFailed: "Could not send.",
  contactLoadFailed: "Could not load messages.",
  whyAenima: "Why Ænima?",
  whyAenimaParagraphs: [
    "Ænima blends two words into one.",
    "Anima: Latin for soul or life force. The psychologist Carl Jung used it to describe the hidden side of our inner self.",
    "Enema: a cleanse, flushing out what no longer serves you.",
    "Together, Ænima means a cleansing of the soul: letting go of what holds you back to make room for change and growth.",
    "The name was first coined by the band Tool for their 1996 album of the same name. The Æ joins the two words in a single letter, just as this app joins body and mind on the same path.",
  ],
  habitNames: {
    weight: "Weight",
    cold_bath: "Cold bath",
    meditation: "Meditation",
    training: "Training",
    shake: "Protein",
    yoga: "Yoga stretch",
    red_light: "Red light",
    laughter: "Laughter",
    reading: "Reading",
    supplements: "Supplements",
    sun: "Sun",
    hydration: "Hydration",
    walk: "Walk",
    treadmill: "Treadmill",
    bike: "Bike",
  },
};

const fr: Messages = {
  history: "Historique",
  training: "Entraînement",
  yogaStretch: "Yoga / Étirements",
  account: "Compte",
  menu: "Menu",
  meditation: "Méditation",
  hours: "h",
  minutes: "min",
  hoursWheel: "Heures",
  minutesWheel: "Minutes",
  stopwatch: "Chronomètre",
  start: "Commencer",
  pause: "Pause",
  resume: "Reprendre",
  finishSave: "Terminer et enregistrer",
  reset: "Réinitialiser",
  remaining: "restant",
  elapsed: "écoulé",
  saving: "Enregistrement…",
  meditationOptions: "Durée de méditation",
  beforeYouBegin: "Avant de commencer",
  quoteTitle: "Une pensée pour cette séance",
  ready: "Je suis prêt !",
  cancel: "Annuler",
  optional: "Optionnel",
  sinceYouStarted: "Depuis vos débuts",
  session: "séance",
  sessions: "séances",
  started: "Début",
  noStartDate: "Pas encore de date de début",
  streak: "Série",
  allUsers: "Tous les utilisateurs",
  communityTotal: "Total de la communauté",
  meditator: "méditant",
  meditators: "méditants",
  noSessions: "Aucune séance pour l'instant.",
  confirm: "Confirmer",
  deleteSession: "Supprimer la séance",
  deleteWorkout: "Supprimer l'entraînement",
  deleteExercise: "Supprimer l'exercice",
  deleteWeight: "Supprimer l'entrée",
  close: "Fermer",
  inviteCode: "Code d'invitation",
  loading: "Chargement…",
  copy: "Copier",
  regenerateInvite: "Régénérer le code d'invitation",
  currentPassword: "Mot de passe actuel",
  newPassword: "Nouveau mot de passe",
  changePassword: "Changer le mot de passe",
  signOut: "Déconnexion",
  signOutAll: "Déconnecter tous les appareils",
  confirmSignOutAll: "Confirmer la déconnexion de tous les appareils",
  language: "Langue",
  english: "English",
  french: "Français",
  unit: "Unité",
  pounds: "lb",
  kilograms: "kg",
  stop: "Arrêter",
  exercises: "Exercices",
  exerciseName: "Nom de l'exercice",
  sets: "Séries",
  reps: "Répétitions",
  weightUsed: "Poids utilisé",
  addExercise: "Ajouter l'exercice",
  saveExercise: "Enregistrer l'exercice",
  editExercise: "Modifier l'exercice",
  noExercises: "Aucun exercice pour l'instant.",
  noWorkouts: "Aucun entraînement pour l'instant.",
  thisWeek: "Cette semaine",
  workout: "entraînement",
  workouts: "entraînements",
  trainingTime: "temps d'entraînement",
  yogaTime: "temps de yoga / étirements",
  workoutSaved: "Entraînement enregistré.",
  loadTrainingError: "Impossible de charger vos entraînements.",
  saveWorkoutFailed: "Impossible d'enregistrer l'entraînement.",
  intervalTimer: "Minuteur à intervalles",
  intervalWorkoutName: "Nom de la séance",
  newIntervalWorkout: "Nouvelle séance",
  saveIntervalWorkout: "Enregistrer la séance",
  editIntervalWorkout: "Modifier la séance",
  deleteIntervalWorkout: "Supprimer la séance d’intervalles",
  noIntervalWorkouts: "Aucune séance d’intervalles enregistrée.",
  freeSession: "Séance libre",
  freeSessionHint: "Sans programme, note simplement ton temps",
  addBlock: "Ajouter un bloc",
  removeBlock: "Retirer le bloc",
  block: "Bloc",
  effort: "Effort",
  pausePhase: "Pause",
  repetitions: "Répétitions",
  seconds: "s",
  secondsWheel: "Secondes",
  effortMinutesWheel: "Minutes d’effort",
  effortSecondsWheel: "Secondes d’effort",
  pauseMinutesWheel: "Minutes de pause",
  pauseSecondsWheel: "Secondes de pause",
  repetitionsWheel: "Répétitions",
  intervalSaved: "Séance d’intervalles enregistrée.",
  intervalSaveFailed: "Impossible d’enregistrer la séance d’intervalles.",
  intervalSessionSaved: "Séance d’intervalles ajoutée à l’historique.",
  optionalExercise: "Nom de l’exercice (optionnel)",
  weightTrend: "Tendance du poids",
  noWeights: "Aucune entrée de poids pour l'instant.",
  saveWeightFailed: "Impossible d'enregistrer ce poids.",
  unitSaveFailed: "Impossible d'enregistrer l'unité.",
  signIn: "Connexion",
  joinWithInvite: "S'inscrire avec un code d'invitation",
  signInLede: "Connectez-vous à votre journal de méditation privé.",
  joinLede: "Inscrivez-vous avec un code d'invitation du propriétaire.",
  username: "Nom d'utilisateur",
  displayName: "Nom affiché",
  password: "Mot de passe",
  createAccount: "Créer un compte",
  pleaseWait: "Veuillez patienter…",
  loadLogError: "Impossible de charger votre journal.",
  sessionSaved: "Séance enregistrée.",
  saveFailed: "Impossible d'enregistrer. Réessayez Terminer et enregistrer.",
  signOutFailed: "Impossible de se déconnecter.",
  deleteFailed: "Impossible de supprimer cette séance.",
  inviteCopied: "Code d'invitation copié.",
  inviteRegenerateFailed: "Impossible de régénérer le code d'invitation.",
  inviteRegenerated: "Code d'invitation régénéré.",
  passwordUpdateFailed: "Impossible de mettre à jour le mot de passe.",
  passwordUpdated: "Mot de passe mis à jour. Les autres appareils ont été déconnectés.",
  languageSaveFailed: "Impossible d'enregistrer la langue.",
  couldNotContinue: "Impossible de continuer.",
  couldNotContinueRetry: "Impossible de continuer. Réessayez.",
  invalidInvite: "Code d'invitation invalide",
  usernameRules: "Utilisez de 3 à 32 lettres, chiffres, espaces ou tirets bas.",
  passwordRules: "Le mot de passe doit compter de 8 à 128 caractères.",
  displayNameLong: "Le nom affiché est trop long.",
  usernameTaken: "Ce nom d'utilisateur est déjà pris.",
  currentPasswordWrong: "Le mot de passe actuel est incorrect.",
  badCredentials: "Nom d'utilisateur ou mot de passe incorrect",
  tooManyAttempts: "Trop de tentatives. Réessayez plus tard.",
  forbidden: "Accès refusé",
  invalidRequest: "Requête invalide",
  appDescription: "Une minuterie de méditation et un journal de séances.",
  habits: "Habitudes",
  habitTracker: "Suivi des habitudes",
  week: "Semaine",
  month: "Mois",
  year: "Année",
  previousMonth: "Mois précédent",
  nextMonth: "Mois suivant",
  previousYear: "Année précédente",
  nextYear: "Année suivante",
  addRow: "Ajouter une ligne",
  removeRow: "Retirer",
  habitChoice: "Habitude",
  noHabitRows: "Aucune ligne d’habitude pour l’instant.",
  noHabitChecks: "Aucune coche pour cette période.",
  habitSaveFailed: "Impossible d’enregistrer l’habitude.",
  habitLoadFailed: "Impossible de charger le suivi des habitudes.",
  list: "Liste",
  settings: "Réglages",
  deleteAllHistory: "Supprimer tout l’historique",
  confirmDeleteAllHistory: "Confirmer la suppression de tout l’historique",
  historyDeleted: "Historique supprimé.",
  historyDeleteFailed: "Impossible de supprimer l’historique.",
  contactUs: "Nous joindre",
  whatsNew: "Quoi de neuf ?",
  suggestions: "Suggestions",
  review: "Avis",
  messages: "Messages",
  stars: "Étoiles",
  send: "Envoyer",
  sentThanks: "Envoyé, merci",
  noMessages: "Aucun message pour l’instant.",
  contactSendFailed: "Impossible d’envoyer.",
  contactLoadFailed: "Impossible de charger les messages.",
  whyAenima: "Pourquoi Ænima ?",
  whyAenimaParagraphs: [
    "Ænima unit deux mots en un seul.",
    "Anima : mot latin qui signifie âme ou souffle de vie. Le psychologue Carl Jung l’utilisait pour décrire la part cachée de notre être intérieur.",
    "Enema : un nettoyage, pour évacuer ce qui ne nous sert plus.",
    "Ensemble, Ænima signifie un nettoyage de l’âme : se libérer de ce qui nous retient pour faire place au changement et à la croissance.",
    "Le nom a d’abord été inventé par le groupe Tool pour leur album du même nom, sorti en 1996. Le Æ réunit les deux mots en une seule lettre, tout comme cette app réunit le corps et l’esprit sur un même chemin.",
  ],
  habitNames: {
    weight: "Poids",
    cold_bath: "Bain froid",
    meditation: "Méditation",
    training: "Entraînement",
    shake: "Protéine",
    yoga: "Yoga stretch",
    red_light: "Lumière rouge",
    laughter: "Rire",
    reading: "Lecture",
    supplements: "Suppléments",
    sun: "Soleil",
    hydration: "Hydratation",
    walk: "Marche",
    treadmill: "Tapis roulant",
    bike: "Vélo",
  },
};

export const dictionaries: Record<Lang, Messages> = { en, fr };

export function isLang(value: unknown): value is Lang {
  return value === "en" || value === "fr";
}

export function messages(lang: Lang): Messages {
  return dictionaries[lang];
}

export function localeFor(lang: Lang): string {
  return lang === "fr" ? "fr-CA" : "en-CA";
}

export function langFromTags(tags: readonly string[]): Lang {
  for (const tag of tags) {
    const normalized = tag.trim().toLowerCase();
    if (!normalized) continue;
    return normalized === "fr" || normalized.startsWith("fr-") || normalized.startsWith("fr_") ? "fr" : "en";
  }
  return "en";
}

export function langFromAcceptLanguage(header: string | null): Lang {
  if (!header) return "en";
  const tags = header.split(",").map((part) => part.split(";")[0] ?? "");
  return langFromTags(tags);
}

export function translateApiError(lang: Lang, message: string | undefined, fallback: string): string {
  if (!message) return fallback;
  const table = dictionaries[lang];
  const known: Record<string, string> = {
    "Invalid invite code": table.invalidInvite,
    "Use 3 to 32 letters, numbers, spaces, or underscores.": table.usernameRules,
    "Password must be 8 to 128 characters.": table.passwordRules,
    "Display name is too long.": table.displayNameLong,
    "That username is taken.": table.usernameTaken,
    "Current password is incorrect.": table.currentPasswordWrong,
    "Incorrect username or password": table.badCredentials,
    "Too many attempts. Try again later.": table.tooManyAttempts,
    Forbidden: table.forbidden,
    "Invalid request": table.invalidRequest,
    "Could not create account": table.couldNotContinue,
  };
  return known[message] ?? (lang === "en" ? message : fallback);
}

export function formatTotal(totalSeconds: number, lang: Lang): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const locale = localeFor(lang);
  if (safe === 0) return lang === "fr" ? "0 min" : "0 min";
  if (safe < 60) {
    return new Intl.NumberFormat(locale).format(safe) + (lang === "fr" ? " s" : "s");
  }
  const minutes = Math.floor(safe / 60);
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (hours === 0) return `${new Intl.NumberFormat(locale).format(minutes)} min`;
  if (lang === "fr") {
    return rem === 0
      ? `${new Intl.NumberFormat(locale).format(hours)} h`
      : `${new Intl.NumberFormat(locale).format(hours)} h ${new Intl.NumberFormat(locale).format(rem)} min`;
  }
  return `${hours}h ${rem}m`;
}

export function formatDay(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleDateString(localeFor(lang), {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatWhen(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleString(localeFor(lang), {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

