// ==================== GAME.JS ====================
// Gestion complète du jeu — écrans, PIN, apps, indices

let currentStory = null;
let gameState = {
  pinAttempts: 0,
  unlockedClues: [],
  foundEvidence: [],
  playerAccusations: {},
  selectedSuspect: null,
  currentApp: null,
  currentContact: null
};
let pinBuffer = "";

document.addEventListener("DOMContentLoaded", () => {
  console.log("🎮 game.js chargé");
  initializeGame();
});

// ========== INITIALISATION ==========

function initializeGame() {
  console.log("🔄 Initialisation du jeu...");

  currentStory = getCurrentStory();

  if (!currentStory) {
    const stories = getAllStories();
    if (stories.length === 0) {
      console.error("❌ Aucune histoire disponible !");
      return;
    }
    currentStory = stories[0];
    setCurrentStory(currentStory.id);
    console.log("✅ Histoire chargée par défaut :", currentStory.title);
  }

  if (!currentStory.pin) {
    console.warn("⚠️ Cette histoire n'a pas de PIN défini, valeur par défaut '0000' appliquée");
    currentStory.pin = "0000";
  }

  const savedState = loadGameState();
  if (savedState) {
    gameState = { ...gameState, ...savedState };
    if (!gameState.playerAccusations) gameState.playerAccusations = {};
  }

  const titleEl = document.getElementById("storyTitle");
  if (titleEl) titleEl.textContent = currentStory.title || "Téléphone verrouillé";

  renderPinDots();

  showScreen("pinScreen");
}

function renderPinDots() {
  const container = document.getElementById("pinDots");
  if (!container || !currentStory.pin) return;
  container.innerHTML = "";
  for (let i = 0; i < currentStory.pin.length; i++) {
    const dot = document.createElement("div");
    dot.className = "pin-dot";
    container.appendChild(dot);
  }
}

function loadGameState() {
  const raw = localStorage.getItem("gameState_" + currentStory?.id);
  return raw ? JSON.parse(raw) : null;
}

function saveCurrentGameState() {
  if (!currentStory) return;
  localStorage.setItem("gameState_" + currentStory.id, JSON.stringify(gameState));
}

// ========== ÉCRAN PIN ==========

function pressDigit(digit) {
  if (!currentStory || !currentStory.pin) return;
  if (pinBuffer.length >= currentStory.pin.length) return;

  pinBuffer += digit;
  updatePinDisplay();

  if (pinBuffer.length === currentStory.pin.length) {
    setTimeout(checkPin, 150);
  }
}

function pressDelete() {
  pinBuffer = pinBuffer.slice(0, -1);
  updatePinDisplay();
}

function updatePinDisplay() {
  const dots = document.querySelectorAll(".pin-dot");
  dots.forEach((dot, i) => {
    dot.classList.toggle("filled", i < pinBuffer.length);
  });
}

function clearPin() {
  pinBuffer = "";
  updatePinDisplay();
}

function checkPin() {
  if (pinBuffer === currentStory.pin) {
    console.log("✅ PIN correct");
    vibrate([50]);
    const feedback = document.getElementById("pinFeedback");
    if (feedback) feedback.textContent = "";
    setTimeout(() => {
      showScreen("homeScreen");
    }, 300);
  } else {
    console.log("❌ PIN incorrect");
    gameState.pinAttempts++;
    saveCurrentGameState();
    vibrate([100, 50, 100]);

    const feedback = document.getElementById("pinFeedback");
    if (feedback) feedback.textContent = "Code incorrect";

    const pinContainer = document.getElementById("pinDots");
    if (pinContainer) {
      pinContainer.classList.add("shake");
      setTimeout(() => pinContainer.classList.remove("shake"), 500);
    }
    setTimeout(() => clearPin(), 400);
  }
}

function togglePinHint() {
  const hintBox = document.getElementById("pinHint");
  if (!hintBox) return;

  if (!hintBox.classList.contains("hidden")) {
    hintBox.classList.add("hidden");
    return;
  }

  if (currentStory.pinHint) {
    hintBox.textContent = `💡 Indice : ${currentStory.pinHint}`;
  } else {
    hintBox.textContent = "Aucun indice disponible pour ce code.";
  }
  hintBox.classList.remove("hidden");
}

// ========== NAVIGATION ÉCRANS ==========

function showScreen(screenName) {
  document.querySelectorAll("[data-screen]").forEach((s) => {
    s.classList.add("hidden");
  });
  const target = document.querySelector(`[data-screen="${screenName}"]`);
  if (target) {
    target.classList.remove("hidden");
  } else {
    console.warn("⚠️ Écran introuvable :", screenName);
  }
}

function openApp(appName) {
  console.log(`📱 Ouverture app : ${appName}`);
  gameState.currentApp = appName;
  saveCurrentGameState();

  switch (appName) {
    case "messages": renderContactList(); break;
    case "mail": renderMail(); break;
    case "notes": renderNotes(); break;
    case "photos": renderPhotos(); break;
    case "calls": renderCalls(); break;
    case "uber": renderUber(); break;
    case "suspects": renderSuspects(); break;
  }

  showScreen(`${appName}Screen`);
}

function goHome() {
  console.log("🏠 Retour à l'accueil");
  gameState.currentApp = null;
  saveCurrentGameState();
  showScreen("homeScreen");
}

// ========== MESSAGES ==========

function renderContactList() {
  const container = document.getElementById("contactList");
  if (!container || !currentStory.apps.messages) return;

  const contacts = {};
  currentStory.apps.messages.forEach((msg) => {
    if (!contacts[msg.sender]) contacts[msg.sender] = [];
    contacts[msg.sender].push(msg);
  });

  container.innerHTML = "";
  Object.keys(contacts).forEach((sender) => {
    const msgs = contacts[sender];
    const lastMsg = msgs[msgs.length - 1];
    const isLocked = lastMsg.locked && !gameState.unlockedClues.includes(lastMsg.unlocksClue);

    const card = document.createElement("div");
    card.className = "contact-item";
    card.onclick = () => openConversation(sender);
    card.innerHTML = `
      <div class="contact-avatar">${sender.charAt(0).toUpperCase()}</div>
      <div class="contact-info">
        <div class="contact-name">${escapeHtml(sender)}</div>
        <div class="contact-preview">${isLocked ? "🔒 Message verrouillé" : escapeHtml(lastMsg.content)}</div>
      </div>
      <div class="contact-time">${lastMsg.time}</div>
    `;
    container.appendChild(card);
  });
}

function openConversation(sender) {
  gameState.currentContact = sender;
  saveCurrentGameState();

  const container = document.getElementById("chatMessages");
  const titleEl = document.getElementById("chatContactName");
  if (titleEl) titleEl.textContent = sender;
  if (!container) return;

  const msgs = currentStory.apps.messages.filter((m) => m.sender === sender);

  container.innerHTML = "";
  msgs.forEach((msg) => {
    const isLocked = msg.locked && !gameState.unlockedClues.includes(msg.unlocksClue);

    const bubble = document.createElement("div");
    bubble.className = "message-bubble received";

    if (isLocked) {
      bubble.innerHTML = `
        <div class="locked-message" onclick="tryUnlockMessage('${msg.id}', '${msg.unlocksClue}')">
          🔒 <em>Message verrouillé — cliquer pour tenter de débloquer</em>
        </div>
      `;
    } else {
      bubble.innerHTML = `
        <div class="bubble-content">${escapeHtml(msg.content)}</div>
        <div class="bubble-time">${msg.time}</div>
        ${renderEvidenceButton(msg.id, "messages", msg.unlocksClue)}
      `;
    }
    container.appendChild(bubble);
  });

  showScreen("chatScreen");
}

function backToMessages() {
  showScreen("messagesScreen");
  renderContactList();
}

function tryUnlockMessage(msgId, clueId) {
  const answer = prompt("🔒 Ce message semble important. Entrez le mot de passe pour le déverrouiller :");
  if (!answer) return;

  const msg = currentStory.apps.messages.find((m) => m.id === msgId);
  if (!msg) return;

  const expectedPassword = msg.unlockPassword || "";

  if (answer.trim().toLowerCase() === expectedPassword.trim().toLowerCase()) {
    unlockClue(clueId);
    vibrate([50, 30, 50]);
    alert("🔓 Message déverrouillé !");
    openConversation(gameState.currentContact);
  } else {
    vibrate([100, 50, 100]);
    alert("❌ Mot de passe incorrect.");
  }
}

// ========== MAIL ==========

function renderMail() {
  const container = document.getElementById("mailList");
  if (!container || !currentStory.apps.mail) return;

  container.innerHTML = "";
  currentStory.apps.mail.forEach((mail) => {
    const isLocked = mail.locked && !gameState.unlockedClues.includes(mail.unlocksClue);
    const card = document.createElement("div");
    card.className = "mail-card";

    if (isLocked) {
      card.innerHTML = `
        <div class="locked-message" onclick="tryUnlockGeneric('mail', '${mail.id}', '${mail.unlocksClue}')">
          🔒 <em>Email verrouillé — cliquer pour tenter de débloquer</em>
        </div>
      `;
    } else {
      card.innerHTML = `
        <div class="mail-from">${escapeHtml(mail.from)}</div>
        <div class="mail-subject">${escapeHtml(mail.subject)}</div>
        <div class="mail-date">${mail.date}</div>
        <div class="mail-body">${escapeHtml(mail.body)}</div>
        ${renderEvidenceButton(mail.id, "mail", mail.unlocksClue)}
      `;
    }
    container.appendChild(card);
  });
}

// ========== NOTES ==========

function renderNotes() {
  const container = document.getElementById("notesList");
  if (!container || !currentStory.apps.notes) return;

  container.innerHTML = "";
  currentStory.apps.notes.forEach((note) => {
    const isLocked = note.locked && !gameState.unlockedClues.includes(note.unlocksClue);
    const card = document.createElement("div");
    card.className = "note-card";

    if (isLocked) {
      card.innerHTML = `
        <div class="locked-message" onclick="tryUnlockGeneric('notes', '${note.id}', '${note.unlocksClue}')">
          🔒 <em>Note verrouillée — cliquer pour tenter de débloquer</em>
        </div>
      `;
    } else {
      card.innerHTML = `
        <div class="note-title">${escapeHtml(note.title)}</div>
        <div class="note-content">${escapeHtml(note.content).replace(/\n/g, "<br>")}</div>
        ${renderEvidenceButton(note.id, "notes", note.unlocksClue)}
      `;
    }
    container.appendChild(card);
  });
}

// ========== PHOTOS ==========

function renderPhotos() {
  const container = document.getElementById("photosList");
  if (!container || !currentStory.apps.photos) return;

  container.innerHTML = "";
  currentStory.apps.photos.forEach((photo) => {
    const isLocked = photo.locked && !gameState.unlockedClues.includes(photo.unlocksClue);
    const card = document.createElement("div");
    card.className = "photo-card";

    if (isLocked) {
      card.innerHTML = `
        <div class="locked-message" onclick="tryUnlockGeneric('photos', '${photo.id}', '${photo.unlocksClue}')">
          🔒 <em>Photo verrouillée — cliquer pour tenter de débloquer</em>
        </div>
      `;
    } else {
      card.innerHTML = `
        <img src="${photo.url || 'https://via.placeholder.com/300'}" alt="${escapeHtml(photo.caption || '')}" class="photo-img">
        <div class="photo-caption">${escapeHtml(photo.caption || "")}</div>
        ${renderEvidenceButton(photo.id, "photos", photo.unlocksClue)}
      `;
    }
    container.appendChild(card);
  });
}

// ========== APPELS ==========

function renderCalls() {
  const container = document.getElementById("callsList");
  if (!container || !currentStory.apps.calls) return;

  container.innerHTML = "";
  currentStory.apps.calls.forEach((call) => {
    const isLocked = call.locked && !gameState.unlockedClues.includes(call.unlocksClue);
    const card = document.createElement("div");
    card.className = "call-card";

    if (isLocked) {
      card.innerHTML = `
        <div class="locked-message" onclick="tryUnlockGeneric('calls', '${call.id}', '${call.unlocksClue}')">
          🔒 <em>Appel verrouillé — cliquer pour tenter de débloquer</em>
        </div>
      `;
    } else {
      card.innerHTML = `
        <div class="call-name">📞 ${escapeHtml(call.name)}</div>
        <div class="call-meta">${call.date} • ${call.duration || ""}</div>
        ${renderEvidenceButton(call.id, "calls", call.unlocksClue)}
      `;
    }
    container.appendChild(card);
  });
}

// ========== DÉVERROUILLAGE GÉNÉRIQUE ==========

function tryUnlockGeneric(appType, itemId, clueId) {
  const answer = prompt("🔒 Cet élément semble important. Entrez le mot de passe pour le déverrouiller :");
  if (!answer) return;

  const item = currentStory.apps[appType].find((i) => i.id === itemId);
  if (!item) return;

  const expectedPassword = item.unlockPassword || "";

  if (answer.trim().toLowerCase() === expectedPassword.trim().toLowerCase()) {
    unlockClue(clueId);
    vibrate([50, 30, 50]);
    alert("🔓 Élément déverrouillé !");
    openApp(appType);
  } else {
    vibrate([100, 50, 100]);
    alert("❌ Mot de passe incorrect.");
  }
}

// ========== UBER ==========

function renderUber() {
  const container = document.getElementById("uberList");
  if (!container || !currentStory.apps.uber) return;

  container.innerHTML = "";
  currentStory.apps.uber.forEach((trip) => {
    const card = document.createElement("div");
    card.className = "uber-card";
    card.innerHTML = `
      <div class="route">📍 ${escapeHtml(trip.from)} → ${escapeHtml(trip.to)}</div>
      <div class="meta">${trip.date} • Chauffeur : ${escapeHtml(trip.driver)}</div>
      ${renderEvidenceButton(trip.id, "uber", trip.unlocksClue)}
    `;
    container.appendChild(card);
  });
}

// ========== BOUTON "MARQUER COMME PREUVE" ==========

function renderEvidenceButton(itemId, appType, unlocksClue) {
  const alreadyMarked = isItemAlreadyMarked(itemId, appType);

  if (alreadyMarked) {
    const suspectId = alreadyMarked.suspectId;
    const suspect = currentStory.suspects.find((s) => s.id === suspectId);
    return `
      <div class="evidence-tag marked">
        ✅ Marqué comme preuve contre <strong>${escapeHtml(suspect ? suspect.name : "?")}</strong>
        <button class="btn-unmark" onclick="unmarkEvidence('${itemId}', '${appType}')" title="Retirer">✕</button>
      </div>
    `;
  }

  return `
    <button class="btn btn-evidence" onclick="openEvidencePicker('${itemId}', '${appType}', '${unlocksClue || ''}')">
      🔍 Marquer comme preuve
    </button>
  `;
}

function isItemAlreadyMarked(itemId, appType) {
  for (const suspectId in gameState.playerAccusations) {
    const found = gameState.playerAccusations[suspectId].find(
      (entry) => entry.itemId === itemId && entry.appType === appType
    );
    if (found) return { suspectId, ...found };
  }
  return null;
}

function openEvidencePicker(itemId, appType, unlocksClue) {
  if (!currentStory.suspects || currentStory.suspects.length === 0) {
    alert("Aucun suspect défini pour cette histoire.");
    return;
  }

  const modal = document.getElementById("evidencePickerModal");
  const list = document.getElementById("evidencePickerList");
  if (!modal || !list) {
    console.error("❌ Modal evidencePickerModal introuvable dans le HTML");
    return;
  }

  list.innerHTML = currentStory.suspects
    .map(
      (s) => `
      <button class="btn btn-outline evidence-suspect-choice" onclick="confirmEvidence('${itemId}', '${appType}', '${unlocksClue}', '${s.id}')">
        ${escapeHtml(s.name)}
      </button>
    `
    )
    .join("");

  modal.classList.add("active");
}

function closeEvidencePicker() {
  const modal = document.getElementById("evidencePickerModal");
  if (modal) modal.classList.remove("active");
}

function confirmEvidence(itemId, appType, unlocksClue, suspectId) {
  if (!gameState.playerAccusations[suspectId]) {
    gameState.playerAccusations[suspectId] = [];
  }

  const alreadyExists = gameState.playerAccusations[suspectId].some(
    (entry) => entry.itemId === itemId && entry.appType === appType
  );
  if (alreadyExists) {
    closeEvidencePicker();
    return;
  }

  gameState.playerAccusations[suspectId].push({ itemId, appType, clueId: unlocksClue || null });

  const suspect = currentStory.suspects.find((s) => s.id === suspectId);
  const isRealClueForThisSuspect =
    unlocksClue && suspect && suspect.clues.some((c) => c.id === unlocksClue);

  if (isRealClueForThisSuspect) {
    addEvidence(unlocksClue);
    vibrate([50, 30, 50]);
  } else {
    vibrate([30]);
  }

  saveCurrentGameState();
  closeEvidencePicker();

  if (gameState.currentApp === "messages" && gameState.currentContact) {
    openConversation(gameState.currentContact);
  } else if (gameState.currentApp) {
    openApp(gameState.currentApp);
  }
}

function unmarkEvidence(itemId, appType) {
  for (const suspectId in gameState.playerAccusations) {
    const before = gameState.playerAccusations[suspectId].length;
    gameState.playerAccusations[suspectId] = gameState.playerAccusations[suspectId].filter(
      (entry) => !(entry.itemId === itemId && entry.appType === appType)
    );

    if (gameState.playerAccusations[suspectId].length !== before) {
      recalculateEvidenceForClue(itemId, appType);
    }
  }

  saveCurrentGameState();

  if (gameState.currentApp === "messages" && gameState.currentContact) {
    openConversation(gameState.currentContact);
  } else if (gameState.currentApp) {
    openApp(gameState.currentApp);
  }
}

function recalculateEvidenceForClue(removedItemId, removedAppType) {
  const allItems = [
    ...(currentStory.apps.messages || []),
    ...(currentStory.apps.mail || []),
    ...(currentStory.apps.notes || []),
    ...(currentStory.apps.photos || []),
    ...(currentStory.apps.calls || []),
    ...(currentStory.apps.uber || [])
  ];
  const item = allItems.find((i) => i.id === removedItemId);
  if (!item || !item.unlocksClue) return;

  let stillReferenced = false;
  for (const suspectId in gameState.playerAccusations) {
    if (gameState.playerAccusations[suspectId].some((e) => e.clueId === item.unlocksClue)) {
      stillReferenced = true;
      break;
    }
  }

  if (!stillReferenced) {
    gameState.foundEvidence = gameState.foundEvidence.filter((c) => c !== item.unlocksClue);
  }
}

// ========== GESTION DES INDICES ==========

function unlockClue(clueId) {
  if (!clueId) return;
  if (!gameState.unlockedClues.includes(clueId)) {
    gameState.unlockedClues.push(clueId);
    saveCurrentGameState();
    console.log(`🔓 Indice débloqué : ${clueId}`);
  }
}

function addEvidence(clueId) {
  if (!clueId) return;
  if (!gameState.foundEvidence.includes(clueId)) {
    gameState.foundEvidence.push(clueId);
    saveCurrentGameState();
    console.log(`📍 Preuve trouvée : ${clueId}`);
  }
}

// ========== SUSPECTS ==========

function renderSuspects() {
  const container = document.getElementById("suspectsContainer");
  if (!container || !currentStory.suspects) return;

  let html = "";
  currentStory.suspects.forEach((suspect) => {
    const playerClues = gameState.playerAccusations[suspect.id] || [];
    const isSelected = gameState.selectedSuspect === suspect.id ? "selected" : "";

    const cluesHtml =
      playerClues.length === 0
        ? `<p class="no-evidence">Aucune preuve associée pour l'instant. Explore le téléphone et marque des éléments suspects !</p>`
        : `<ul class="suspect-clues-list">
            ${playerClues
              .map((entry) => {
                const realClue = suspect.clues.find((c) => c.id === entry.clueId);
                const label = realClue ? realClue.name : "Élément marqué (non concluant)";
                return `<li>${realClue ? "🧩" : "❓"} ${escapeHtml(label)}</li>`;
              })
              .join("")}
          </ul>`;

    html += `
      <div class="suspect-card ${isSelected}">
        <div class="suspect-header" onclick="toggleSuspectSelection('${suspect.id}')">
          <div class="suspect-name">👤 ${escapeHtml(suspect.name)}</div>
          <div class="suspect-evidence-count">${playerClues.length} élément(s) marqué(s)</div>
        </div>
        <div class="suspect-body">${cluesHtml}</div>
      </div>
    `;
  });

  container.innerHTML = html;

  // ⬇️ AJOUT DU BOUTON D'ACCUSATION ⬇️
  if (gameState.selectedSuspect) {
    const btn = document.createElement("button");
    btn.id = "accuseBtn";
    btn.className = "btn btn-primary";
    btn.style.margin = "16px";
    btn.style.width = "calc(100% - 32px)";
    btn.textContent = "🚨 Accuser le suspect";
    btn.onclick = () => accuseSuspect();
    container.appendChild(btn);
  }
}

function toggleSuspectSelection(suspectId) {
  gameState.selectedSuspect = gameState.selectedSuspect === suspectId ? null : suspectId;
  saveCurrentGameState();
  renderSuspects();
}

// ========== ACCUSATION FINALE ==========

function accuseSuspect() {
  const suspectId = gameState.selectedSuspect;
  if (!suspectId) {
    alert("Sélectionne d'abord un suspect.");
    return;
  }

  const suspect = currentStory.suspects.find((s) => s.id === suspectId);
  const confirmMsg = `Es-tu sûr de vouloir accuser ${suspect ? suspect.name : "ce suspect"} ? Cette action est définitive.`;
  if (!confirm(confirmMsg)) return;

  const requiredEvidenceCount = currentStory.requiredEvidence ? currentStory.requiredEvidence.length : 0;
  const foundEvidenceCount = currentStory.requiredEvidence
    ? currentStory.requiredEvidence.filter((clueId) => gameState.foundEvidence.includes(clueId)).length
    : 0;

  let resultMessage = "";

  if (suspectId === currentStory.correctSuspect) {
    if (requiredEvidenceCount > 0 && foundEvidenceCount === requiredEvidenceCount) {
      resultMessage = currentStory.resolutionTexts?.correctFull || "🎉 Bravo, tu as identifié le coupable avec toutes les preuves !";
      vibrate([100, 50, 100, 50, 100]);
    } else {
      resultMessage = currentStory.resolutionTexts?.correctWeak || "✅ C'est le bon suspect, mais ton dossier manquait de preuves solides.";
      vibrate([100, 100]);
    }
  } else {
    resultMessage = currentStory.resolutionTexts?.wrongGeneric || "❌ Ce n'était pas le bon suspect. L'enquête continue...";
    vibrate([100, 50, 100]);
  }

  showResolution(resultMessage, foundEvidenceCount, requiredEvidenceCount);
}

function showResolution(message, foundCount, totalCount) {
  const container = document.getElementById("resolutionContainer");
  if (!container) {
    alert(message);
    goHome();
    return;
  }
  container.innerHTML = `
    <div class="resolution-modal">
      <div class="resolution-card">
        <h2>⚖️ Résolution</h2>
        <p>${message}</p>
        <p style="margin-top: 12px;"><strong>Preuves trouvées : ${foundCount}/${totalCount}</strong></p>
        <button class="btn btn-primary" style="margin-top: 16px; width: 100%;" onclick="closeResolution()">Retour à l'accueil</button>
      </div>
    </div>
  `;
  container.style.display = "flex";
}

function closeResolution() {
  const container = document.getElementById("resolutionContainer");
  if (container) {
    container.innerHTML = "";
    container.style.display = "none";
  }
  goHome();
}

// ========== VIBRATIONS ==========

function vibrate(pattern) {
  if (navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}

// ========== UTILITAIRE ==========

function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
// ========== DÉVERROUILLAGE GÉNÉRIQUE ==========

function tryUnlockGeneric(appType, itemId, clueId) {
  const answer = prompt("🔒 Entrez le mot de passe pour déverrouiller cet élément :");
  if (answer === null) return; // annulé
  if (!answer.trim()) return;

  const items = currentStory.apps[appType];
  if (!items) {
    console.error("❌ Type d'app introuvable :", appType);
    return;
  }

  const item = items.find((i) => i.id === itemId);
  if (!item) {
    console.error("❌ Item introuvable :", itemId, "dans", appType);
    return;
  }

  const expectedPassword = (item.unlockPassword || "").trim().toLowerCase();
  const given = answer.trim().toLowerCase();

  console.log("🔍 DEBUG unlock:", { appType, itemId, given, expectedPassword });

  if (given === expectedPassword) {
    item.locked = false;
    if (clueId) unlockClue(clueId);
    vibrate([50, 30, 50]);
    saveCurrentGameState();
    alert("🔓 Élément déverrouillé !");
    openApp(appType); // recharge l'affichage
  } else {
    vibrate([100, 50, 100]);
    alert("❌ Mot de passe incorrect.");
  }
}

// Alias pour les messages (même logique)
function tryUnlockMessage(itemId, clueId) {
  tryUnlockGeneric("messages", itemId, clueId);
}
