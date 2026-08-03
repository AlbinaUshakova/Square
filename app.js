const STORAGE_KEY = "day-grid-v1";
const TEMPLATE_STORAGE_KEY = "day-grid-templates-v1";
const HISTORY_RETENTION_DAYS = 21;
const ONBOARDING_KEY = "day-grid-onboarding-seen";

const state = {
  selectedDate: todayISO(),
  currentView: "tasks",
  selectedConsistencySpan: 7,
  selectedHistoryDate: "",
  onboardingForcedOpen: false,
  days: loadDays(),
  templates: loadTemplates(),
  onboardingSeen: localStorage.getItem(ONBOARDING_KEY) === "true"
};

const elements = {
  onboarding: document.querySelector("#onboarding"),
  onboardingClose: document.querySelector("#onboardingClose"),
  helpButton: document.querySelector("#helpButton"),
  historyDetail: document.querySelector("#historyDetail"),
  historyDetailTitle: document.querySelector("#historyDetailTitle"),
  historyDetailList: document.querySelector("#historyDetailList"),
  grid: document.querySelector("#grid"),
  openSlots: document.querySelector("#openSlots"),
  taskForm: document.querySelector("#taskForm"),
  taskEntry: document.querySelector("#taskEntry"),
  taskSuggestions: document.querySelector("#taskSuggestions"),
  taskHint: document.querySelector("#taskHint"),
  templateForm: document.querySelector("#templateForm"),
  templateEntry: document.querySelector("#templateEntry"),
  templateList: document.querySelector("#templateList"),
  viewTabs: [...document.querySelectorAll(".view-tab")],
  viewPanels: [...document.querySelectorAll(".view-panel")],
  consistencyTabs: [...document.querySelectorAll(".consistency-tab")],
  statStreak: document.querySelector("#statStreak"),
  statConsistencyValue: document.querySelector("#statConsistencyValue"),
  statConsistencyNote: document.querySelector("#statConsistencyNote"),
  statsHistory: document.querySelector("#statsHistory"),
  taskCardTemplate: document.querySelector("#taskCardTemplate")
};

init();

function init() {
  ensureDay(state.selectedDate);

  elements.onboardingClose.addEventListener("click", closeOnboarding);
  elements.helpButton.addEventListener("click", openOnboarding);
  elements.historyDetail.addEventListener("click", (event) => {
    if (event.target === elements.historyDetail) {
      closeHistoryDetail();
    }
  });
  elements.taskForm.addEventListener("submit", handleTaskSubmit);
  elements.taskEntry.addEventListener("input", (event) => {
    handleTaskEntryInput(event);
  });
  elements.templateForm.addEventListener("submit", handleTemplateSubmit);
  elements.viewTabs.forEach((button) => {
    button.addEventListener("click", () => {
      state.currentView = button.dataset.view;
      render();
    });
  });
  elements.consistencyTabs.forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedConsistencySpan = Number(button.dataset.span) || 7;
      renderStats(ensureDay(state.selectedDate));
    });
  });
  render();
}

function render() {
  const day = ensureDay(state.selectedDate);
  elements.grid.dataset.size = String(day.size);
  renderOnboarding();
  renderViewState();

  renderGrid(day);
  renderComposer(day);
  renderStats(day);
  renderTemplates();
  renderHistoryDetail();
}

function renderOnboarding() {
  const isVisible = !state.onboardingSeen || state.onboardingForcedOpen;
  elements.onboarding.classList.toggle("visible", isVisible);
  elements.onboarding.setAttribute("aria-hidden", String(!isVisible));
}

function renderViewState() {
  elements.viewTabs.forEach((button) => {
    const isActive = button.dataset.view === state.currentView;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });

  elements.viewPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.viewPanel === state.currentView);
  });
}

function renderGrid(day) {
  elements.grid.innerHTML = "";
  const tasks = normalizeTasks(day.cells, day.size * day.size);

  tasks.forEach((task, index) => {
    const node = elements.taskCardTemplate.content.firstElementChild.cloneNode(true);
    const checkbox = node.querySelector(".task-check");
    const checkmark = node.querySelector(".checkmark");
    const text = node.querySelector(".task-text");
    const column = index % day.size;
    const row = Math.floor(index / day.size);

    if (column === day.size - 1) {
      node.classList.add("edge-right");
    }

    if (row === day.size - 1) {
      node.classList.add("edge-bottom");
    }

    checkbox.checked = task.done;
    checkbox.id = `task-check-${index}`;
    checkmark.setAttribute("for", checkbox.id);
    checkbox.setAttribute("aria-label", `Task ${index + 1}: completed`);
    checkbox.disabled = !task.text.trim();
    text.value = task.text;
    text.disabled = !task.text.trim();
    text.readOnly = !task.text.trim();
    text.setAttribute("aria-label", `Task ${index + 1}: text`);
    text.classList.toggle("empty", !task.text.trim());

    checkbox.addEventListener("change", () => {
      toggleTaskDone(index, checkbox.checked);
    });

    text.addEventListener("blur", () => {
      commitTaskText(index, task.text, text.value);
    });

    text.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        text.blur();
      }

      if (event.key === "Escape") {
        text.value = task.text;
        text.blur();
      }
    });

    elements.grid.appendChild(node);
  });
}

function renderComposer(day) {
  const openSlots = countOpenSlots(day);
  elements.openSlots.textContent = `${openSlots} open ${openSlots === 1 ? "slot" : "slots"}`;
  elements.taskEntry.disabled = openSlots === 0;
  elements.taskHint.textContent = openSlots === 0
    ? "Complete a full line to open new space."
    : "Each new task lands in a random empty cell.";
  renderTaskSuggestions(getTypedTaskQuery());
}

function renderStats(day) {
  elements.statStreak.textContent = `${getCurrentStreak(state.days)} days`;
  renderConsistencyTabs();
  renderConsistencyMetric(
    state.selectedConsistencySpan,
    elements.statConsistencyValue,
    elements.statConsistencyNote
  );
  renderStatsHistory();
}

function renderConsistencyMetric(span, valueElement, noteElement) {
  if (hasFullDayWindow(state.days, span)) {
    valueElement.textContent = `${getAverageCompletionRate(state.days, span)}%`;
    noteElement.textContent = `Average daily completion across the last ${span} days.`;
    return;
  }

  valueElement.textContent = "Soon";
  noteElement.textContent = `Appears after your first full ${span} days.`;
}

function renderConsistencyTabs() {
  elements.consistencyTabs.forEach((button) => {
    const span = Number(button.dataset.span) || 7;
    const isActive = span === state.selectedConsistencySpan;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });
}

function renderTemplates() {
  elements.templateList.innerHTML = "";

  if (!state.templates.length) {
    const empty = document.createElement("p");
    empty.className = "template-empty";
    empty.textContent = "Save typical tasks here to get quick matches in the square input.";
    elements.templateList.appendChild(empty);
    return;
  }

  state.templates.forEach((template) => {
    const item = document.createElement("article");
    item.className = "template-item";
    item.innerHTML = `
      <p>${template.text}</p>
      <button class="template-remove" type="button" aria-label="Delete typical task">−</button>
    `;

    item.querySelector(".template-remove").addEventListener("click", () => {
      removeTemplate(template.id);
    });

    elements.templateList.appendChild(item);
  });
}

function renderTaskSuggestions(query) {
  elements.taskSuggestions.innerHTML = "";

  const normalizedQuery = query.trim().toLowerCase();
  const currentValue = elements.taskEntry.value.trim().toLowerCase();
  const suggestions = getTemplateMatches(normalizedQuery)
    .filter((template) => template.text.toLowerCase() !== currentValue);

  if (!normalizedQuery || !suggestions.length) {
    elements.taskSuggestions.classList.remove("visible");
    return;
  }

  suggestions.forEach((template) => {
    const button = document.createElement("button");
    button.className = "task-suggestion";
    button.type = "button";
    button.textContent = template.text;
    button.addEventListener("click", () => {
      elements.taskEntry.value = template.text;
      elements.taskEntry.focus();
      renderTaskSuggestions(template.text);
    });
    elements.taskSuggestions.appendChild(button);
  });

  elements.taskSuggestions.classList.add("visible");
}

function getTemplateMatches(query) {
  if (!query) {
    return [];
  }

  return state.templates
    .filter((template) => template.text.toLowerCase().startsWith(query))
    .slice(0, 5);
}

function handleTaskEntryInput() {
  const typedQuery = getTypedTaskQuery().trim();
  const topMatch = getTemplateMatches(typedQuery.toLowerCase())[0];

  if (typedQuery && topMatch && topMatch.text.length > typedQuery.length) {
    elements.taskEntry.value = topMatch.text;
    elements.taskEntry.setSelectionRange(typedQuery.length, topMatch.text.length);
  }

  renderTaskSuggestions(typedQuery);
}

function getTypedTaskQuery() {
  const value = elements.taskEntry.value || "";
  const selectionStart = elements.taskEntry.selectionStart ?? value.length;
  return value.slice(0, selectionStart);
}

function updateDay(date, updater) {
  const snapshot = ensureDay(date);
  updater(snapshot);
  state.days[date] = {
    size: snapshot.size,
    cells: normalizeTasks(snapshot.cells, snapshot.size * snapshot.size),
    createdTotal: snapshot.createdTotal,
    completedTotal: snapshot.completedTotal,
    scoreTotal: snapshot.scoreTotal || 0,
    completedArchive: normalizeCompletedArchive(snapshot.completedArchive)
  };
  pruneDays();
  saveDays();
}

function ensureDay(date) {
  if (!state.days[date]) {
    state.days[date] = {
      size: 3,
      cells: buildTasks(9),
      createdTotal: 0,
      completedTotal: 0,
      scoreTotal: 0,
      completedArchive: []
    };
    saveDays();
  }

  const day = state.days[date];
  day.size = 3;
  day.cells = normalizeTasks(day.cells || day.tasks, day.size * day.size);
  day.createdTotal = Number(day.createdTotal) || day.cells.filter((task) => task.text.trim()).length;
  day.completedTotal = Number(day.completedTotal) || day.cells.filter((task) => task.done && task.text.trim()).length;
  day.scoreTotal = Number(day.scoreTotal) || 0;
  day.completedArchive = normalizeCompletedArchive(day.completedArchive);
  return day;
}

function normalizeTasks(tasks, requiredLength) {
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  return Array.from({ length: requiredLength }, (_, index) => ({
    id: safeTasks[index]?.id || "",
    text: safeTasks[index]?.text || "",
    done: Boolean(safeTasks[index]?.done)
  }));
}

function buildTasks(count) {
  return Array.from({ length: count }, () => ({ text: "", done: false }));
}

function normalizeCompletedArchive(tasks) {
  const safeTasks = Array.isArray(tasks) ? tasks : [];

  return safeTasks
    .filter((task) => typeof task?.text === "string" && task.text.trim())
    .map((task) => ({
      id: task.id || crypto.randomUUID(),
      text: task.text.trim()
    }));
}

function loadDays() {
  try {
    return pruneStoredDays(JSON.parse(localStorage.getItem(STORAGE_KEY)) || {});
  } catch {
    return {};
  }
}

function loadTemplates() {
  try {
    return normalizeTemplates(JSON.parse(localStorage.getItem(TEMPLATE_STORAGE_KEY)) || []);
  } catch {
    return [];
  }
}

function saveDays() {
  pruneDays();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.days));
}

function saveTemplates() {
  localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(state.templates));
}

function closeOnboarding() {
  state.onboardingForcedOpen = false;
  state.onboardingSeen = true;
  localStorage.setItem(ONBOARDING_KEY, "true");
  renderOnboarding();
}

function openOnboarding() {
  state.onboardingForcedOpen = true;
  renderOnboarding();
}

function handleTaskSubmit(event) {
  event.preventDefault();
  const text = elements.taskEntry.value.trim();

  if (!text) {
    return;
  }

  const day = ensureDay(state.selectedDate);
  const openIndexes = getOpenCellIndexes(day.cells);

  if (!openIndexes.length) {
    renderComposer(day);
    return;
  }

  const randomIndex = openIndexes[Math.floor(Math.random() * openIndexes.length)];

  updateDay(state.selectedDate, (draft) => {
    const cells = normalizeTasks(draft.cells, draft.size * draft.size);
    cells[randomIndex] = { id: crypto.randomUUID(), text, done: false };
    draft.cells = cells;
    draft.createdTotal += 1;
  });

  elements.taskEntry.value = "";
  renderTaskSuggestions("");
  render();
}

function handleTemplateSubmit(event) {
  event.preventDefault();
  const text = elements.templateEntry.value.trim();

  if (!text) {
    return;
  }

  const normalized = text.toLowerCase();
  const exists = state.templates.some((template) => template.text.toLowerCase() === normalized);

  if (!exists) {
    state.templates = [
      { id: crypto.randomUUID(), text },
      ...state.templates
    ];
    saveTemplates();
  }

  elements.templateEntry.value = "";
  renderTemplates();
}

function removeTemplate(id) {
  state.templates = state.templates.filter((template) => template.id !== id);
  saveTemplates();
  renderTemplates();
  renderTaskSuggestions(elements.taskEntry.value);
}

function toggleTaskDone(index, done) {
  updateDay(state.selectedDate, (day) => {
    const cells = normalizeTasks(day.cells, day.size * day.size);
    const previous = cells[index];

    if (!previous.text.trim()) {
      return;
    }

    if (previous.done !== done) {
      day.completedTotal += done ? 1 : -1;
    }

    cells[index] = { ...previous, done };
    day.cells = cells;
    clearCompletedLines(day);
  });

  render();
}

function commitTaskText(index, previousText, nextText) {
  const normalizedPrevious = previousText.trim();
  const normalizedNext = nextText.trim();

  if (normalizedPrevious === normalizedNext) {
    return;
  }

  updateDay(state.selectedDate, (day) => {
    const cells = normalizeTasks(day.cells, day.size * day.size);
    const previous = cells[index];

    if (!previous.text.trim()) {
      return;
    }

    if (!normalizedNext) {
      if (previous.done) {
        day.completedTotal = Math.max(0, day.completedTotal - 1);
      }

      cells[index] = emptyTask();
      day.cells = cells;
      return;
    }

    cells[index] = {
      ...previous,
      text: normalizedNext
    };
    day.cells = cells;
  });

  render();
}

function clearCompletedLines(day) {
  const cells = normalizeTasks(day.cells, day.size * day.size);
  const lineIndexes = getCompletedLineIndexes(cells, day.size);

  if (!lineIndexes.size) {
    day.cells = cells;
    return;
  }

  day.scoreTotal += lineIndexes.size;
  day.completedArchive = [
    ...normalizeCompletedArchive(day.completedArchive),
    ...cells
      .filter((task, index) => lineIndexes.has(index) && task.text.trim())
      .map((task) => ({ id: task.id || crypto.randomUUID(), text: task.text.trim() }))
  ];

  const remainingTasks = cells.filter(
    (task, index) => task.text.trim() && !lineIndexes.has(index)
  );

  day.cells = refillCellsWithShuffledTasks(
    remainingTasks,
    day.size * day.size,
    [...lineIndexes]
  );
}

function getCompletedLineIndexes(cells, size) {
  return new Set(getCompletedLines(cells, size).flat());
}

function getCompletedLines(cells, size) {
  const lines = [];

  for (let row = 0; row < size; row += 1) {
    lines.push(Array.from({ length: size }, (_, column) => row * size + column));
  }

  for (let column = 0; column < size; column += 1) {
    lines.push(Array.from({ length: size }, (_, row) => row * size + column));
  }

  lines.push(Array.from({ length: size }, (_, index) => index * (size + 1)));
  lines.push(Array.from({ length: size }, (_, index) => (index + 1) * (size - 1)));

  return lines.filter((line) => line.every((index) => cells[index].text.trim() && cells[index].done));
}

function getOpenCellIndexes(cells) {
  return normalizeTasks(cells, 9)
    .map((task, index) => (!task.text.trim() ? index : -1))
    .filter((index) => index >= 0);
}

function countOpenSlots(day) {
  return getOpenCellIndexes(day.cells).length;
}

function getCompletionRate(day) {
  if (!day) {
    return 0;
  }

  const cells = normalizeTasks(day.cells, day.size * day.size);
  const activeTasks = cells.filter((task) => task.text.trim()).length;
  const activeCompleted = cells.filter((task) => task.text.trim() && task.done).length;
  const totalTasks = activeTasks + (Number(day.scoreTotal) || 0);

  if (!totalTasks) {
    return 0;
  }

  return Math.round(((activeCompleted + (Number(day.scoreTotal) || 0)) / totalTasks) * 100);
}

function renderStatsHistory() {
  elements.statsHistory.innerHTML = "";

  for (let offset = 0; offset < HISTORY_RETENTION_DAYS; offset += 1) {
    const date = shiftISODate(todayISO(), -offset);
    const day = state.days[date];
    const completionRate = getCompletionRate(day);
    const activeLevel = getHistoryIntensity(day);
    const item = document.createElement("article");

    item.className = `history-item level-${activeLevel}`;
    item.innerHTML = `
      <strong>${formatShortDate(date)}</strong>
      <span>${completionRate}%</span>
    `;
    item.setAttribute(
      "aria-label",
      `${formatAccessibleDate(date)}: ${completionRate}% complete`
    );
    item.addEventListener("click", () => {
      openHistoryDetail(date);
    });

    elements.statsHistory.appendChild(item);
  }
}

function renderHistoryDetail() {
  const isVisible = Boolean(state.selectedHistoryDate);
  elements.historyDetail.classList.toggle("visible", isVisible);
  elements.historyDetail.setAttribute("aria-hidden", String(!isVisible));

  if (!isVisible) {
    elements.historyDetailList.innerHTML = "";
    return;
  }

  const date = state.selectedHistoryDate;
  const day = state.days[date] || null;
  const closedTasks = getClosedTasksForDay(day);

  elements.historyDetailTitle.textContent = formatAccessibleDate(date);
  elements.historyDetailList.innerHTML = "";

  if (!closedTasks.length) {
    const empty = document.createElement("p");
    empty.className = "history-detail-empty";
    empty.textContent = "No closed tasks saved for this day yet.";
    elements.historyDetailList.appendChild(empty);
    return;
  }

  closedTasks.forEach((task, index) => {
    const item = document.createElement("article");
    item.className = "history-detail-item";
    item.innerHTML = `<span>${index + 1}</span><textarea class="history-detail-text" rows="2" spellcheck="false">${task.text}</textarea>`;
    const text = item.querySelector(".history-detail-text");

    text.addEventListener("blur", () => {
      commitHistoryTaskText(date, task, text.value);
    });

    text.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        text.blur();
      }

      if (event.key === "Escape") {
        text.value = task.text;
        text.blur();
      }
    });

    elements.historyDetailList.appendChild(item);
  });
}

function openHistoryDetail(date) {
  state.selectedHistoryDate = date;
  renderHistoryDetail();
}

function closeHistoryDetail() {
  state.selectedHistoryDate = "";
  renderHistoryDetail();
}

function commitHistoryTaskText(date, task, nextText) {
  const normalizedNext = nextText.trim();
  const normalizedPrevious = task.text.trim();

  if (!normalizedNext || normalizedNext === normalizedPrevious) {
    renderHistoryDetail();
    return;
  }

  updateDay(date, (day) => {
    if (task.source === "archive") {
      day.completedArchive = normalizeCompletedArchive(day.completedArchive).map((entry) =>
        entry.id === task.id
          ? { ...entry, text: normalizedNext }
          : entry
      );
      return;
    }

    const cells = normalizeTasks(day.cells, day.size * day.size).map((cell) =>
      cell.id === task.id
        ? { ...cell, text: normalizedNext }
        : cell
    );
    day.cells = cells;
  });

  renderHistoryDetail();
}

function getAverageCompletionRate(days, span) {
  const rates = [];

  for (let offset = 0; offset < span; offset += 1) {
    const date = shiftISODate(todayISO(), -offset);
    rates.push(getCompletionRate(days[date]));
  }

  return Math.round(rates.reduce((sum, rate) => sum + rate, 0) / span);
}

function hasFullDayWindow(days, span) {
  const entries = Object.keys(days).sort();

  if (!entries.length) {
    return false;
  }

  const earliestDate = entries[0];
  return earliestDate <= shiftISODate(todayISO(), -(span - 1));
}

function getCurrentStreak(days) {
  let streak = 0;

  for (let offset = 0; offset < HISTORY_RETENTION_DAYS; offset += 1) {
    const date = shiftISODate(todayISO(), -offset);

    if (!hasCompletedTask(days[date])) {
      break;
    }

    streak += 1;
  }

  return streak;
}

function hasCompletedTask(day) {
  return getCompletionCount(day) > 0;
}

function getCompletionCount(day) {
  if (!day) {
    return 0;
  }

  const cells = normalizeTasks(day.cells, 9);
  const activeCompleted = cells.filter((task) => task.text.trim() && task.done).length;
  return activeCompleted + (Number(day.scoreTotal) || 0);
}

function getClosedTasksForDay(day) {
  if (!day) {
    return [];
  }

  const archived = normalizeCompletedArchive(day.completedArchive);
  const currentClosed = normalizeTasks(day.cells, 9)
    .filter((task) => task.text.trim() && task.done)
    .map((task) => ({
      id: task.id || crypto.randomUUID(),
      text: task.text.trim(),
      source: "cell"
    }));

  return [
    ...archived.map((task) => ({ ...task, source: "archive" })),
    ...currentClosed
  ];
}

function getHistoryIntensity(day) {
  const rate = getCompletionRate(day);

  if (rate >= 100) {
    return 4;
  }

  if (rate >= 70) {
    return 3;
  }

  if (rate >= 35) {
    return 2;
  }

  if (rate > 0) {
    return 1;
  }

  return 0;
}

function emptyTask() {
  return { id: "", text: "", done: false };
}

function refillCellsWithShuffledTasks(tasks, totalCells, preferredIndexes = []) {
  const shuffledTasks = shuffleTasks(tasks);
  const cells = buildTasks(totalCells);
  const availableIndexes = Array.from({ length: totalCells }, (_, index) => index);

  if (shuffledTasks.length && preferredIndexes.length) {
    const shuffledPreferred = shuffleTasks(preferredIndexes);
    const forcedIndex = shuffledPreferred[0];
    cells[forcedIndex] = shuffledTasks.shift();
    availableIndexes.splice(availableIndexes.indexOf(forcedIndex), 1);
  }

  shuffleTasks(availableIndexes);

  shuffledTasks.forEach((task, index) => {
    cells[availableIndexes[index]] = task;
  });

  return cells;
}

function shuffleTasks(tasks) {
  const shuffled = [...tasks];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled;
}

function pruneDays() {
  state.days = pruneStoredDays(state.days);
}

function pruneStoredDays(days) {
  const entries = Object.entries(days);
  const cutoff = new Date(`${todayISO()}T12:00:00`);
  cutoff.setDate(cutoff.getDate() - (HISTORY_RETENTION_DAYS - 1));

  // Keep only the last 21 days of history in storage.
  return Object.fromEntries(
    entries
      .filter(([date]) => new Date(`${date}T12:00:00`) >= cutoff)
      .map(([date, day]) => [date, normalizeDayData(day)])
  );
}

function normalizeDayData(day) {
  const normalizedCells = normalizeTasks(day?.cells || day?.tasks, 9);
  const createdTotal = Number(day?.createdTotal);
  const completedTotal = Number(day?.completedTotal);

  return {
    size: 3,
    cells: normalizedCells,
    createdTotal: Number.isFinite(createdTotal)
      ? createdTotal
      : normalizedCells.filter((task) => task.text.trim()).length,
    completedTotal: Number.isFinite(completedTotal)
      ? completedTotal
      : normalizedCells.filter((task) => task.done && task.text.trim()).length,
    scoreTotal: Number(day?.scoreTotal) || (Number(day?.linesClearedTotal) || 0) * 3,
    completedArchive: normalizeCompletedArchive(day?.completedArchive)
  };
}

function normalizeTemplates(templates) {
  const safeTemplates = Array.isArray(templates) ? templates : [];

  return safeTemplates
    .filter((template) => typeof template?.text === "string" && template.text.trim())
    .map((template) => ({
      id: template.id || crypto.randomUUID(),
      text: template.text.trim()
    }));
}

function todayISO() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function formatShortDate(date) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric"
  }).format(new Date(`${date}T12:00:00`));
}

function formatAccessibleDate(date) {
  return new Intl.DateTimeFormat("en", {
    month: "long",
    day: "numeric",
    year: "numeric"
  }).format(new Date(`${date}T12:00:00`));
}

function shiftISODate(date, days) {
  const shifted = new Date(`${date}T12:00:00`);
  shifted.setDate(shifted.getDate() + days);
  return shifted.toISOString().slice(0, 10);
}
