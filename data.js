// ==================== DATA.JS ====================
// Gestion complète du stockage localStorage pour l'éditeur et le jeu

// ========== CONSTANTES ==========
const STORAGE_KEY_STORIES = "storyEditorData";
const STORAGE_KEY_CURRENT = "currentStoryId";
const STORAGE_KEY_GAME_STATE = "gameState";

// ========== INITIALISATION DES DONNÉES ==========

function loadAllStories() {
  const stored = localStorage.getItem(STORAGE_KEY_STORIES);
  if (!stored) {
    // Créer une histoire par défaut
    const defaultStory = createDefaultStory();
    saveAllStories([defaultStory]);
    return [defaultStory];
  }
  return JSON.parse(stored);
}

function saveAllStories(stories) {
  localStorage.setItem(STORAGE_KEY_STORIES, JSON.stringify(stories));
}

function getAllStories() {
  return loadAllStories();
}

function getStory(storyId) {
  const stories = getAllStories();
  return stories.find((s) => s.id === storyId);
}

function saveStory(story) {
  const stories = getAllStories();
  const index = stories.findIndex((s) => s.id === story.id);
  if (index >= 0) {
    stories[index] = story;
  } else {
    stories.push(story);
  }
  saveAllStories(stories);
}

// ========== GESTION DE L'HISTOIRE COURANTE ==========

function setCurrentStory(storyId) {
  localStorage.setItem(STORAGE_KEY_CURRENT, storyId);
}

function getCurrentStory() {
  const storyId = localStorage.getItem(STORAGE_KEY_CURRENT);
  if (!storyId) return null;
  return getStory(storyId);
}

function clearCurrentStory() {
  localStorage.removeItem(STORAGE_KEY_CURRENT);
}

// ========== GESTION DE L'ÉTAT DU JEU ==========

function saveGameState(state) {
  localStorage.setItem(STORAGE_KEY_GAME_STATE, JSON.stringify(state));
}

function getGameState() {
  const stored = localStorage.getItem(STORAGE_KEY_GAME_STATE);
  return stored ? JSON.parse(stored) : null;
}

function clearGameState() {
  localStorage.removeItem(STORAGE_KEY_GAME_STATE);
}

// ========== HISTOIRE PAR DÉFAUT ==========

function createDefaultStory() {
  return {
    id: "story_default_001",
    title: "Le Mystère du Téléphone de Léa",
    intro: "Léa a disparu il y a 3 jours. Son téléphone a été retrouvé dans un parc abandonné. Tu dois explorer ses messages, emails, photos et appels pour découvrir ce qui s'est passé et identifier le responsable.",
    pin: "9072",
    pinHint: "Anniversaire de Léa (09/07/2000)",
    suspects: [
      {
        id: "suspect_1",
        name: "Marc (ami proche)",
        clues: [
          {
            id: "clue_1",
            name: "Message supprimé (recovered)",
            description: "Un SMS envoyé à 22h30 : 'Je viens te chercher, sois prête'"
          },
          {
            id: "clue_2",
            name: "Localisation GPS",
            description: "Données de localisation montrant que Marc était près du parc à 23h00"
          }
        ]
      },
      {
        id: "suspect_2",
        name: "Sarah (rivale)",
        clues: [
          {
            id: "clue_3",
            name: "Email menaçant",
            description: "Email envoyé le jour de la disparition : 'Tu vas regretter ce que tu as fait'"
          },
          {
            id: "clue_4",
            name: "Photo compromettante",
            description: "Photo trouvée dans les fichiers supprimés : Sarah et Léa en dispute"
          }
        ]
      },
      {
        id: "suspect_3",
        name: "Thomas (ex-petit ami)",
        clues: [
          {
            id: "clue_5",
            name: "Appel manqué",
            description: "5 appels manqués de Thomas le jour de la disparition"
          },
          {
            id: "clue_6",
            name: "Note trouvée",
            description: "Note brouillon : 'Je dois lui parler, c'est urgent'"
          }
        ]
      }
    ],
    correctSuspect: "suspect_1",
    requiredEvidence: ["clue_1", "clue_2"],
    resolutionTexts: {
      correctFull: "✅ BRAVO ! Marc était bien responsable. Les SMS et la localisation GPS le prouvent sans doute. Léa a été retrouvée saine et sauve. Marc l'avait emmenée contre son gré après un différend.",
      correctWeak: "🤔 Tu as raison, c'est Marc... mais tu n'as pas assez de preuves. Il faudrait les SMS ET la localisation pour l'accuser formellement.",
      wrongGeneric: "❌ Non, ce n'est pas la bonne personne. Continue à explorer le téléphone pour trouver le vrai responsable."
    },
    apps: {
      messages: [
        {
          id: "msg_1",
          sender: "Marc",
          content: "Hey, tu vas bien ? On se voit ce soir ?",
          time: "14:32",
          locked: false,
          unlocksClue: ""
        },
        {
          id: "msg_2",
          sender: "Marc",
          content: "????",
          time: "22:30",
          locked: true,
          unlocksClue: "clue_1"
        },
        {
          id: "msg_3",
          sender: "Sarah",
          content: "T'es vraiment une salope lol",
          time: "18:45",
          locked: false,
          unlocksClue: ""
        },
        {
          id: "msg_4",
          sender: "Maman",
          content: "Ma chérie, rentre pas trop tard ce soir :)",
          time: "20:00",
          locked: false,
          unlocksClue: ""
        }
      ],
      mail: [
        {
          id: "mail_1",
          from: "sarah.durand@gmail.com",
          subject: "À propos de Marc",
          body: "Tu vas regretter ce que tu as fait. Je te le promets.",
          date: "15 mars 2024",
          locked: true,
          unlocksClue: "clue_3"
        },
        {
          id: "mail_2",
          from: "university@sorbonne.fr",
          subject: "Confirmation d'inscription",
          body: "Bienvenue à la Sorbonne, Léa. Ton inscription pour le semestre est confirmée.",
          date: "10 mars 2024",
          locked: false,
          unlocksClue: ""
        }
      ],
      notes: [
        {
          id: "note_1",
          title: "À faire",
          content: "- Appeler maman\n- Finir le projet histoire\n- Répondre à Thomas",
          locked: false,
          unlocksClue: ""
        },
        {
          id: "note_2",
          title: "Brouillon",
          content: "Je dois lui parler, c'est urgent. Il faut que j'explique ce qui s'est passé avec Marc.",
          locked: true,
          unlocksClue: "clue_6"
        }
      ],
      photos: [
        {
          id: "photo_1",
          description: "Selfie avec les copines",
          date: "12 mars 2024",
          locked: false,
          unlocksClue: ""
        },
        {
          id: "photo_2",
          description: "Dispute avec Sarah — marquage date exacte du jour",
          date: "15 mars 2024",
          locked: true,
          unlocksClue: "clue_4"
        },
        {
          id: "photo_3",
          description: "Vacances à la mer (l'été dernier)",
          date: "20 août 2023",
          locked: false,
          unlocksClue: ""
        }
      ],
      calls: [
        {
          id: "call_1",
          contact: "Maman",
          time: "19:30",
          duration: "4m 12s",
          type: "incoming"
        },
        {
          id: "call_2",
          contact: "Thomas",
          time: "20:15",
          duration: "—",
          type: "missed"
        },
        {
          id: "call_3",
          contact: "Thomas",
          time: "20:18",
          duration: "—",
          type: "missed"
        },
        {
          id: "call_4",
          contact: "Thomas",
          time: "20:25",
          duration: "—",
          type: "missed"
        },
        {
          id: "call_5",
          contact: "Thomas",
          time: "20:32",
          duration: "—",
          type: "missed"
        },
        {
          id: "call_6",
          contact: "Thomas",
          time: "20:45",
          duration: "—",
          type: "missed"
        }
      ],
      uber: [
        {
          id: "uber_1",
          from: "Rue de la Paix, 75000 Paris",
          to: "Rue du Château, 75000 Paris",
          date: "15 mars 2024, 22:50",
          driver: "Marc D."
        },
        {
          id: "uber_2",
          from: "Rue du Château, 75000 Paris",
          to: "Parc Monceau, 75008 Paris",
          date: "15 mars 2024, 23:30",
          driver: "Marc D."
        }
      ]
    }
  };
}

// ========== UTILITAIRES ==========

function generateId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
