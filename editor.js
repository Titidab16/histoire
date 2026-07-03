// ==================== EDITOR.JS ====================
// Mode création d'histoires — gestion complète des suspects, indices, apps, preuves

let editingStoryId = null;

document.addEventListener("DOMContentLoaded", () => {
  renderStoryList();
  setupEventListeners();
});

// ========== ÉCOUTEURS GLOBAUX ==========

function setupEventListeners() {
  const newStoryBtn = document.getElementById("newStoryBtn");
  if (newStoryBtn) newStoryBtn.addEventListener("click", createNewStory);

  const exportAllBtn = document.getElementById("exportAllBtn");
  if (exportAllBtn) exportAllBtn.addEventListener("click", exportAllStories);

  const importFile = document.getElementById("importFile");
  if (importFile) importFile.addEventListener("change", importStories);
}

// ========== CRÉER UNE NOUVELLE HISTOIRE ==========

function createNewStory() {
  const newStory = {
    id: generateId("story"),
    title: "Nouvelle histoire",
    intro: "Décris le contexte de ton enquête ici...",
    pin: "1234",
    pinHint: "",
    suspects: [],
    correctSuspect: "",
    requiredEvidence: [],
    resolutionTexts: {
      correctFull: "Bravo, tu as trouvé le coupable avec toutes les preuves !",
      correctWeak: "C'est le bon coupable, mais il manque des preuves.",
      wrongGeneric: "Ce n'est pas la bonne personne."
    },
    apps: {
      messages: [],
      mail: [],
      notes: [],
      photos: [],
      calls: [],
      uber: []
    }
  };

  saveStory(newStory);
  renderStoryList();
  editStory(newStory.id);
}

// ========== LISTE DES HISTOIRES ==========

function renderStoryList() {
  const container = document.getElementById("storyListContainer");
  if (!container) return;

  const stories = getAllStories();

  if (stories.length === 0) {
    container.innerHTML = `<p style="opacity:0.6;text-align:center;padding:40px;">Aucune histoire pour le moment. Clique sur "Créer une histoire" !</p>`;
    return;
  }

  container.innerHTML = `
    <div class="section-header">
      <h2>📚 Tes histoires (${stories.length})</h2>
    </div>
    <div class="stories-grid">
      ${stories
        .map(
          (story) => `
        <div class="story-card">
          <div class="story-card-header">
            <div>
              <div class="story-card-title">${escapeHtml(story.title)}</div>
              <div class="story-card-meta">PIN: ${escapeHtml(story.pin)} • ${story.suspects.length} suspect(s)</div>
            </div>
          </div>
          <p style="font-size:.8rem;opacity:.7;">${escapeHtml((story.intro || "").substring(0, 90))}${story.intro.length > 90 ? "..." : ""}</p>
          <div class="story-card-actions">
            <button class="btn btn-primary btn-sm" onclick="editStory('${story.id}')">✏️ Éditer</button>
            <button class="btn btn-outline btn-sm" onclick="playStory('${story.id}')">🎮 Jouer</button>
            <button class="btn btn-outline btn-sm" onclick="duplicateStory('${story.id}')">📋 Dupliquer</button>
            <button class="btn btn-danger btn-sm" onclick="deleteStory('${story.id}')">🗑️ Supprimer</button>
          </div>
        </div>
      `
        )
        .join("")}
    </div>
  `;
}

// ========== ÉDITER UNE HISTOIRE ==========

function editStory(storyId) {
  const story = getStory(storyId);
  if (!story) {
    alert("Histoire non trouvée.");
    return;
  }

  editingStoryId = storyId;
  setCurrentStory(storyId);
  document.getElementById("storyListContainer").innerHTML = "";
  renderEditorForm(story);
}

// ========== FORMULAIRE D'ÉDITION ==========

function renderEditorForm(story) {
  const container = document.getElementById("editorContainer");
  if (!container) return;

  const suspectOptions = story.suspects
    .map((s) => `<option value="${s.id}" ${story.correctSuspect === s.id ? "selected" : ""}>${escapeHtml(s.name)}</option>`)
    .join("");

  const evidenceOptions = story.suspects
    .flatMap((s) =>
      s.clues.map(
        (clue) =>
          `<option value="${clue.id}" ${story.requiredEvidence.includes(clue.id) ? "selected" : ""}>${escapeHtml(
            s.name
          )} - ${escapeHtml(clue.name)}</option>`
      )
    )
    .join("");

  container.innerHTML = `
    <div class="editor-topbar">
      <h2>✏️ Édition : ${escapeHtml(story.title)}</h2>
      <button class="btn btn-ghost" onclick="backToList()">← Retour à la liste</button>
    </div>

    <!-- Infos générales -->
    <section class="form-section">
      <h3>📋 Informations générales</h3>
      <div class="form-group">
        <label>Titre de l'histoire</label>
        <input type="text" id="storyTitle" value="${escapeHtml(story.title)}" placeholder="Ex: Le téléphone de Léa">
      </div>
      <div class="form-group">
        <label>Introduction / Contexte</label>
        <textarea id="storyIntro" rows="3" placeholder="Décris le contexte de l'enquête...">${escapeHtml(story.intro)}</textarea>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Code PIN (sans espaces)</label>
          <input type="text" id="storyPin" value="${escapeHtml(story.pin)}" placeholder="Ex: 1234" maxlength="10">
        </div>
        <div class="form-group">
          <label>Indice pour le PIN (optionnel)</label>
          <input type="text" id="pinHint" value="${escapeHtml(story.pinHint)}" placeholder="Ex: Anniversaire de Léa">
        </div>
      </div>
    </section>

    <!-- Suspects -->
    <section class="form-section">
      <div class="section-header">
        <h3>👥 Suspects</h3>
      </div>
      <div id="suspectsList" class="dynamic-list"></div>
      <button class="btn btn-outline" style="margin-top:10px;" onclick="addSuspect()">+ Ajouter un suspect</button>
    </section>

    <!-- Suspect coupable -->
    <section class="form-section">
      <h3>🎯 Suspect coupable</h3>
      <div class="form-group">
        <select id="correctSuspectSelect">
          <option value="">-- Sélectionne le coupable --</option>
          ${suspectOptions}
        </select>
      </div>
    </section>

    <!-- Preuves requises -->
    <section class="form-section">
      <h3>📌 Preuves requises pour accuser</h3>
      <p style="font-size:.8rem;opacity:.6;margin-bottom:8px;">Sélectionne (Ctrl/Cmd + clic) les indices nécessaires pour valider une accusation.</p>
      <div class="form-group">
        <select id="requiredEvidenceSelect" multiple style="min-height:150px;">
          ${evidenceOptions}
        </select>
      </div>
    </section>

    <!-- Textes de résolution -->
    <section class="form-section">
      <h3>💬 Messages de résolution</h3>
      <div class="form-group">
        <label>Accusation correcte + toutes preuves</label>
        <textarea id="resolutionCorrectFull" rows="2">${escapeHtml(story.resolutionTexts.correctFull)}</textarea>
      </div>
      <div class="form-group">
        <label>Accusation correcte + preuves manquantes</label>
        <textarea id="resolutionCorrectWeak" rows="2">${escapeHtml(story.resolutionTexts.correctWeak)}</textarea>
      </div>
      <div class="form-group">
        <label>Accusation incorrecte (générique)</label>
        <textarea id="resolutionWrongGeneric" rows="2">${escapeHtml(story.resolutionTexts.wrongGeneric)}</textarea>
      </div>
    </section>

    <!-- Apps -->
    <section class="form-section">
      <h3>📱 Contenu des apps</h3>
      <div class="tabs">
        <button class="tab active" data-tab="messages" onclick="switchTab('messages', this)">💬 Messages</button>
        <button class="tab" data-tab="mail" onclick="switchTab('mail', this)">📧 Emails</button>
        <button class="tab" data-tab="notes" onclick="switchTab('notes', this)">📝 Notes</button>
        <button class="tab" data-tab="photos" onclick="switchTab('photos', this)">📸 Photos</button>
        <button class="tab" data-tab="calls" onclick="switchTab('calls', this)">☎️ Appels</button>
        <button class="tab" data-tab="uber" onclick="switchTab('uber', this)">🚗 Uber</button>
      </div>

      <div id="messagesTab" class="tab-content active">
        <div id="messagesList" class="dynamic-list"></div>
        <button class="btn btn-outline" style="margin-top:10px;" onclick="addAppItem('messages')">+ Ajouter un message</button>
      </div>

      <div id="mailTab" class="tab-content">
        <div id="mailList" class="dynamic-list"></div>
        <button class="btn btn-outline" style="margin-top:10px;" onclick="addAppItem('mail')">+ Ajouter un email</button>
      </div>

      <div id="notesTab" class="tab-content">
        <div id="notesList" class="dynamic-list"></div>
        <button class="btn btn-outline" style="margin-top:10px;" onclick="addAppItem('notes')">+ Ajouter une note</button>
      </div>

      <div id="photosTab" class="tab-content">
        <div id="photosList" class="dynamic-list"></div>
        <button class="btn btn-outline" style="margin-top:10px;" onclick="addAppItem('photos')">+ Ajouter une photo</button>
      </div>

      <div id="callsTab" class="tab-content">
        <div id="callsList" class="dynamic-list"></div>
        <button class="btn btn-outline" style="margin-top:10px;" onclick="addAppItem('calls')">+ Ajouter un appel</button>
      </div>

      <div id="uberTab" class="tab-content">
        <div id="uberList" class="dynamic-list"></div>
        <button class="btn btn-outline" style="margin-top:10px;" onclick="addAppItem('uber')">+ Ajouter un trajet</button>
      </div>
    </section>

    <!-- Actions finales -->
    <section class="form-section" style="text-align:center;padding:30px 0;">
      <button class="btn btn-primary" onclick="saveStoryChanges()">💾 Sauvegarder l'histoire</button>
      <button class="btn btn-outline" onclick="playStory('${story.id}')">🎮 Jouer à cette histoire</button>
      <button class="btn btn-ghost" onclick="backToList()">← Retour à la liste</button>
    </section>
  `;

  renderSuspectsList(story);
  renderAppItems(story, "messages");
}

function backToList() {
  editingStoryId = null;
  document.getElementById("editorContainer").innerHTML = "";
  renderStoryList();
}

// ========== GESTION DES SUSPECTS ==========

function renderSuspectsList(story) {
  const container = document.getElementById("suspectsList");
  if (!container) return;

  if (story.suspects.length === 0) {
    container.innerHTML = `<p style="opacity:.5;font-size:.85rem;">Aucun suspect. Ajoutes-en un !</p>`;
    return;
  }

  container.innerHTML = story.suspects
    .map(
      (suspect) => `
    <div class="dynamic-item">
      <div class="dynamic-item-header">
        <input type="text" value="${escapeHtml(suspect.name)}" placeholder="Nom du suspect"
          style="flex:1;background:#141420;border:1px solid rgba(255,255,255,.1);color:#fff;border-radius:8px;padding:8px 10px;font-weight:700;"
          onchange="updateSuspectName('${suspect.id}', this.value)">
        <div class="dynamic-item-actions">
          <button class="btn btn-danger btn-sm" onclick="removeSuspect('${suspect.id}')">🗑️</button>
        </div>
      </div>
      <div class="dynamic-list" style="margin-left:0;">
        ${suspect.clues
          .map(
            (clue) => `
          <div class="item-fields" style="margin-bottom:8px;background:#141420;padding:10px;border-radius:8px;">
            <div class="full-width" style="display:flex;justify-content:space-between;align-items:center;">
              <label style="margin:0;">Indice</label>
              <button class="btn btn-danger btn-sm" onclick="removeClue('${suspect.id}', '${clue.id}')">🗑️</button>
            </div>
            <div class="full-width">
              <input type="text" value="${escapeHtml(clue.name)}" placeholder="Nom de l'indice"
                onchange="updateClueName('${suspect.id}', '${clue.id}', this.value)">
            </div>
            <div class="full-width">
              <textarea placeholder="Description de l'indice" onchange="updateClueDesc('${suspect.id}', '${clue.id}', this.value)">${escapeHtml(
                clue.description
              )}</textarea>
            </div>
          </div>
        `
          )
          .join("")}
      </div>
      <button class="btn btn-outline btn-sm" style="margin-top:6px;" onclick="addClue('${suspect.id}')">+ Ajouter un indice</button>
    </div>
  `
    )
    .join("");
}

function addSuspect() {
  const story = getCurrentStory();
  if (!story) return;

  story.suspects.push({
    id: generateId("suspect"),
    name: "Nouveau suspect",
    clues: []
  });

  saveStory(story);
  renderEditorForm(story);
}

function removeSuspect(suspectId) {
  const story = getCurrentStory();
  if (!story) return;

  story.suspects = story.suspects.filter((s) => s.id !== suspectId);
  story.correctSuspect = story.correctSuspect === suspectId ? "" : story.correctSuspect;
  story.requiredEvidence = story.requiredEvidence.filter((eid) => {
    return story.suspects.some((s) => s.clues.some((c) => c.id === eid));
  });

  saveStory(story);
  renderEditorForm(story);
}

function updateSuspectName(suspectId, newName) {
  const story = getCurrentStory();
  if (!story) return;

  const suspect = story.suspects.find((s) => s.id === suspectId);
  if (suspect) {
    suspect.name = newName;
    saveStory(story);
  }
}

function addClue(suspectId) {
  const story = getCurrentStory();
  if (!story) return;

  const suspect = story.suspects.find((s) => s.id === suspectId);
  if (!suspect) return;

  suspect.clues.push({
    id: generateId("clue"),
    name: "Nouvel indice",
    description: ""
  });

  saveStory(story);
  renderEditorForm(story);
}

function removeClue(suspectId, clueId) {
  const story = getCurrentStory();
  if (!story) return;

  const suspect = story.suspects.find((s) => s.id === suspectId);
  if (suspect) {
    suspect.clues = suspect.clues.filter((c) => c.id !== clueId);
    story.requiredEvidence = story.requiredEvidence.filter((eid) => eid !== clueId);
    saveStory(story);
    renderEditorForm(story);
  }
}

function updateClueName(suspectId, clueId, newName) {
  const story = getCurrentStory();
  if (!story) return;

  const suspect = story.suspects.find((s) => s.id === suspectId);
  if (suspect) {
    const clue = suspect.clues.find((c) => c.id === clueId);
    if (clue) {
      clue.name = newName;
      saveStory(story);
    }
  }
}

function updateClueDesc(suspectId, clueId, newDesc) {
  const story = getCurrentStory();
  if (!story) return;

  const suspect = story.suspects.find((s) => s.id === suspectId);
  if (suspect) {
    const clue = suspect.clues.find((c) => c.id === clueId);
    if (clue) {
      clue.description = newDesc;
      saveStory(story);
    }
  }
}

// ========== GESTION DES TABS D'APPS ==========

function switchTab(tabName, btnEl) {
  document.querySelectorAll(".tab-content").forEach((tab) => tab.classList.remove("active"));
  document.querySelectorAll(".tab").forEach((btn) => btn.classList.remove("active"));

  const tabElement = document.getElementById(tabName + "Tab");
  if (tabElement) tabElement.classList.add("active");
  if (btnEl) btnEl.classList.add("active");

  renderAppItems(getCurrentStory(), tabName);
}

// ========== RENDU DES ITEMS D'APPS (générique) ==========

function renderAppItems(story, appType) {
  if (!story) return;

  const containerIds = {
    messages: "messagesList",
    mail: "mailList",
    notes: "notesList",
    photos: "photosList",
    calls: "callsList",
    uber: "uberList"
  };

  const containerId = containerIds[appType];
  const container = document.getElementById(containerId);
  if (!container) return;

  const items = story.apps[appType] || [];

  if (items.length === 0) {
    container.innerHTML = `<p style="opacity:.5;font-size:.85rem;">Aucun élément. Ajoutes-en un !</p>`;
    return;
  }

  container.innerHTML = items
    .map((item) => renderAppItemFields(story.id, appType, item))
    .join("");
}

// ========== CHAMPS "VERROU / MOT DE PASSE / INDICE" COMMUNS ==========

function renderLockFields(storyId, appType, item) {
  return `
    <div class="form-row">
      <div>
        <label>
          <input type="checkbox" ${item.locked ? "checked" : ""}
            onchange="updateAppField('${storyId}', '${appType}', '${item.id}', 'locked', this.checked)">
          Verrouillé
        </label>
      </div>
      <div>
        <label>Mot de passe de déverrouillage</label>
        <input type="text" value="${escapeHtml(item.unlockPassword || "")}" placeholder="Ex: 1234"
          onchange="updateAppField('${storyId}', '${appType}', '${item.id}', 'unlockPassword', this.value)">
      </div>
      <div>
        <label>Débloque l'indice</label>
        <select onchange="updateAppField('${storyId}', '${appType}', '${item.id}', 'unlocksClue', this.value)">
          ${getAllCluesOptions(storyId, item.unlocksClue)}
        </select>
      </div>
    </div>
  `;
}

function renderAppItemFields(storyId, appType, item) {
  let fieldsHtml = "";

  switch (appType) {
    case "messages":
      fieldsHtml = `
        <div class="form-row">
          <div>
            <label>Expéditeur</label>
            <input type="text" value="${escapeHtml(item.sender || "")}" placeholder="Ex: Léa"
              onchange="updateAppField('${storyId}', 'messages', '${item.id}', 'sender', this.value)">
          </div>
          <div>
            <label>Heure</label>
            <input type="text" value="${escapeHtml(item.time || "")}" placeholder="Ex: 14:32"
              onchange="updateAppField('${storyId}', 'messages', '${item.id}', 'time', this.value)">
          </div>
        </div>
        <div class="full-width">
          <label>Contenu du message</label>
          <textarea placeholder="Contenu du message..."
            onchange="updateAppField('${storyId}', 'messages', '${item.id}', 'content', this.value)">${escapeHtml(item.content || "")}</textarea>
        </div>
        ${renderLockFields(storyId, "messages", item)}
      `;
      break;

    case "mail":
      fieldsHtml = `
        <div class="form-row">
          <div>
            <label>Expéditeur</label>
            <input type="text" value="${escapeHtml(item.from || "")}" placeholder="Ex: contact@mail.com"
              onchange="updateAppField('${storyId}', 'mail', '${item.id}', 'from', this.value)">
          </div>
          <div>
            <label>Date</label>
            <input type="text" value="${escapeHtml(item.date || "")}" placeholder="Ex: 12/03/2026"
              onchange="updateAppField('${storyId}', 'mail', '${item.id}', 'date', this.value)">
          </div>
        </div>
        <div class="full-width">
          <label>Sujet</label>
          <input type="text" value="${escapeHtml(item.subject || "")}" placeholder="Sujet de l'email"
            onchange="updateAppField('${storyId}', 'mail', '${item.id}', 'subject', this.value)">
        </div>
        <div class="full-width">
          <label>Corps du message</label>
          <textarea placeholder="Contenu de l'email..."
            onchange="updateAppField('${storyId}', 'mail', '${item.id}', 'body', this.value)">${escapeHtml(item.body || "")}</textarea>
        </div>
        ${renderLockFields(storyId, "mail", item)}
      `;
      break;

    case "notes":
      fieldsHtml = `
        <div class="full-width">
          <label>Titre</label>
          <input type="text" value="${escapeHtml(item.title || "")}" placeholder="Titre de la note"
            onchange="updateAppField('${storyId}', 'notes', '${item.id}', 'title', this.value)">
        </div>
        <div class="full-width">
          <label>Contenu</label>
          <textarea placeholder="Contenu de la note..."
            onchange="updateAppField('${storyId}', 'notes', '${item.id}', 'content', this.value)">${escapeHtml(item.content || "")}</textarea>
        </div>
        ${renderLockFields(storyId, "notes", item)}
      `;
      break;

    case "photos":
      fieldsHtml = `
        <div class="full-width">
          <label>URL de la photo</label>
          <input type="text" value="${escapeHtml(item.url || "")}" placeholder="https://..."
            onchange="updateAppField('${storyId}', 'photos', '${item.id}', 'url', this.value)">
        </div>
        <div class="full-width">
          <label>Légende</label>
          <input type="text" value="${escapeHtml(item.caption || "")}" placeholder="Légende de la photo"
            onchange="updateAppField('${storyId}', 'photos', '${item.id}', 'caption', this.value)">
        </div>
        ${renderLockFields(storyId, "photos", item)}
      `;
      break;

    case "calls":
      fieldsHtml = `
        <div class="form-row">
          <div>
            <label>Nom du contact</label>
            <input type="text" value="${escapeHtml(item.name || "")}" placeholder="Ex: Léa"
              onchange="updateAppField('${storyId}', 'calls', '${item.id}', 'name', this.value)">
          </div>
          <div>
            <label>Date</label>
            <input type="text" value="${escapeHtml(item.date || "")}" placeholder="Ex: 12/03/2026 - 14:32"
              onchange="updateAppField('${storyId}', 'calls', '${item.id}', 'date', this.value)">
          </div>
        </div>
        <div class="form-row">
          <div>
            <label>Durée</label>
            <input type="text" value="${escapeHtml(item.duration || "")}" placeholder="Ex: 3 min 12s"
              onchange="updateAppField('${storyId}', 'calls', '${item.id}', 'duration', this.value)">
          </div>
        </div>
        ${renderLockFields(storyId, "calls", item)}
      `;
      break;

    case "uber":
      fieldsHtml = `
        <div class="form-row">
          <div>
            <label>Départ</label>
            <input type="text" value="${escapeHtml(item.from || "")}" placeholder="Ex: Rue de la Paix"
              onchange="updateAppField('${storyId}', 'uber', '${item.id}', 'from', this.value)">
          </div>
          <div>
            <label>Arrivée</label>
            <input type="text" value="${escapeHtml(item.to || "")}" placeholder="Ex: Gare Centrale"
              onchange="updateAppField('${storyId}', 'uber', '${item.id}', 'to', this.value)">
          </div>
        </div>
        <div class="form-row">
          <div>
            <label>Date</label>
            <input type="text" value="${escapeHtml(item.date || "")}" placeholder="Ex: 12/03/2026 - 22:14"
              onchange="updateAppField('${storyId}', 'uber', '${item.id}', 'date', this.value)">
          </div>
          <div>
            <label>Chauffeur</label>
            <input type="text" value="${escapeHtml(item.driver || "")}" placeholder="Ex: Marc D."
              onchange="updateAppField('${storyId}', 'uber', '${item.id}', 'driver', this.value)">
          </div>
        </div>
        ${renderLockFields(storyId, "uber", item)}
      `;
      break;
  }

  return `
    <div class="item-fields" style="margin-bottom:12px;background:#141420;padding:12px;border-radius:8px;">
      <div class="full-width" style="display:flex;justify-content:flex-end;">
        <button class="btn btn-danger btn-sm" onclick="removeAppItem('${appType}', '${item.id}')">🗑️ Supprimer</button>
      </div>
      ${fieldsHtml}
    </div>
  `;
}

function addAppItem(appType) {
  const story = getCurrentStory();
  if (!story) return;

  const newItem = {
    id: generateId("item"),
    locked: false,
    unlockPassword: "",
    unlocksClue: ""
  };

  switch (appType) {
    case "messages":
      newItem.sender = "";
      newItem.content = "";
      newItem.time = "";
      break;
    case "mail":
      newItem.from = "";
      newItem.subject = "";
      newItem.body = "";
      newItem.date = "";
      break;
    case "notes":
      newItem.title = "";
      newItem.content = "";
      break;
    case "photos":
      newItem.url = "";
      newItem.caption = "";
      break;
    case "calls":
      newItem.name = "";
      newItem.date = "";
      newItem.duration = "";
      break;
    case "uber":
      newItem.from = "";
      newItem.to = "";
      newItem.date = "";
      newItem.driver = "";
      break;
  }

  if (!story.apps[appType]) story.apps[appType] = [];
  story.apps[appType].push(newItem);
  saveStory(story);
  renderAppItems(story, appType);
}

function removeAppItem(appType, itemId) {
  const story = getCurrentStory();
  if (!story) return;

  story.apps[appType] = story.apps[appType].filter((item) => item.id !== itemId);
  saveStory(story);
  renderAppItems(story, appType);
}

function updateAppField(storyId, appType, itemId, fieldName, fieldValue) {
  const story = getStory(storyId);
  if (!story) return;

  const item = story.apps[appType].find((i) => i.id === itemId);
  if (item) {
    item[fieldName] = fieldValue;
    saveStory(story);
  }
}

// ========== SAUVEGARDER LES MODIFICATIONS ==========

function saveStoryChanges() {
  const story = getCurrentStory();
  if (!story) {
    alert("Erreur : aucune histoire sélectionnée.");
    return;
  }

  story.title = document.getElementById("storyTitle")?.value || story.title;
  story.intro = document.getElementById("storyIntro")?.value || story.intro;
  story.pin = document.getElementById("storyPin")?.value || story.pin;
  story.pinHint = document.getElementById("pinHint")?.value || story.pinHint;
  story.correctSuspect = document.getElementById("correctSuspectSelect")?.value || story.correctSuspect;

  const requiredEvidenceSelect = document.getElementById("requiredEvidenceSelect");
  if (requiredEvidenceSelect) {
    story.requiredEvidence = Array.from(requiredEvidenceSelect.selectedOptions).map((opt) => opt.value);
  }

  story.resolutionTexts.correctFull =
    document.getElementById("resolutionCorrectFull")?.value || story.resolutionTexts.correctFull;
  story.resolutionTexts.correctWeak =
    document.getElementById("resolutionCorrectWeak")?.value || story.resolutionTexts.correctWeak;
  story.resolutionTexts.wrongGeneric =
    document.getElementById("resolutionWrongGeneric")?.value || story.resolutionTexts.wrongGeneric;

  saveStory(story);
  alert("✅ Histoire sauvegardée avec succès !");
  backToList();
}

// ========== DUPLIQUER / SUPPRIMER / JOUER ==========

function duplicateStory(storyId) {
  const originalStory = getStory(storyId);
  if (!originalStory) return;

  const newStory = JSON.parse(JSON.stringify(originalStory));
  newStory.id = generateId("story");
  newStory.title = originalStory.title + " (copie)";

  saveStory(newStory);
  renderStoryList();
  alert("✅ Histoire dupliquée !");
}

function deleteStory(storyId) {
  if (!confirm("⚠️ Supprimer cette histoire ? Cette action est irréversible.")) return;

  const stories = getAllStories();
  const filtered = stories.filter((s) => s.id !== storyId);
  saveAllStories(filtered);

  renderStoryList();
  alert("✅ Histoire supprimée !");
}

function playStory(storyId) {
  setCurrentStory(storyId);
  window.location.href = "index.html";
}

// ========== EXPORT / IMPORT ==========

function exportAllStories() {
  const stories = getAllStories();
  const dataStr = JSON.stringify(stories, null, 2);
  const dataBlob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(dataBlob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `stories-export-${new Date().getTime()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function importStories(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const importedStories = JSON.parse(e.target.result);
      if (!Array.isArray(importedStories)) {
        alert("❌ Format invalide : le fichier doit contenir un tableau JSON.");
        return;
      }

      const allStories = getAllStories();
      const newStories = importedStories.filter(
        (imported) => !allStories.some((existing) => existing.id === imported.id)
      );

      if (newStories.length === 0) {
        alert("⚠️ Aucune nouvelle histoire à importer (doublons détectés).");
        return;
      }

      allStories.push(...newStories);
      saveAllStories(allStories);

      alert(`✅ ${newStories.length} histoire(s) importée(s) !`);
      renderStoryList();
    } catch (err) {
      alert(`❌ Erreur lors de la lecture du fichier : ${err.message}`);
    }
  };
  reader.readAsText(file);
}

// ========== INDICES (pour les selects "Débloque l'indice") ==========

function getAllCluesOptions(storyId, currentValue) {
  const story = getStory(storyId);
  if (!story || !story.suspects) return `<option value="">— Aucun —</option>`;

  let options = `<option value="">— Aucun —</option>`;
  story.suspects.forEach((suspect) => {
    if (suspect.clues && suspect.clues.length > 0) {
      options += `<optgroup label="${escapeHtml(suspect.name)}">`;
      suspect.clues.forEach((clue) => {
        const selected = clue.id === currentValue ? "selected" : "";
        options += `<option value="${clue.id}" ${selected}>${escapeHtml(clue.name)}</option>`;
      });
      options += `</optgroup>`;
    }
  });
  return options;
}

// ========== UTILITAIRES ==========

function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
