export type WhatsNewEntry = {
  version: string;
  en: string[];
  fr: string[];
};

// Newest entry first. Add the next version at the top of this list.
export const whatsNew: WhatsNewEntry[] = [
  {
    version: "V0.1.1B",
    en: [
      "Finishing a Meditation or Training session checks that habit for today.",
      "Pick which habit to see in Month and Year, with habit names in yellow.",
      "A success % in Month and Year.",
    ],
    fr: [
      "Terminer une séance de méditation ou d’entraînement coche cette habitude pour aujourd’hui.",
      "Choisir quelle habitude voir dans le Mois et l’Année, avec les noms d’habitudes en jaune.",
      "Un % de réussite dans le Mois et l’Année.",
    ],
  },
  {
    version: "V0.1.0B",
    en: [
      "Habit tracker with weekly squares, and rows you add or remove with a red X.",
      "Habit list, and habits checked today move to the bottom.",
      "Habits History with Week, Month cards, Year with 12 months, the Weight graph, and an editable List.",
      "Delete all history.",
      "Meditation and Training.",
      "English and Français.",
      "Contact us for suggestions and reviews.",
      "Why Ænima page, and this What's new page.",
    ],
    fr: [
      "Suivi des habitudes avec des cases pour la semaine, et des lignes à ajouter ou retirer avec un X rouge.",
      "Liste des habitudes, et les habitudes cochées aujourd’hui passent en bas.",
      "Historique des habitudes : Semaine, cartes du Mois, Année avec 12 mois, graphique du Poids, et Liste modifiable.",
      "Supprimer tout l’historique.",
      "Méditation et Entraînement.",
      "English et Français.",
      "Nous joindre pour les suggestions et les avis.",
      "Page Pourquoi Ænima ?, et cette page Quoi de neuf ?",
    ],
  },
];
