const STORAGE_KEY = "day-grid-v1";
const TEMPLATE_STORAGE_KEY = "day-grid-templates-v1";
const BOARD_SIZE_KEY = "day-grid-size-v1";
const STARTED_KEY = "square-started-v1";
const VIEW_HASHES = { home: "#home", tasks: "#square", stats: "#stats", templates: "#library" };
const HISTORY_RETENTION_DAYS = 21;
const GRID_SIZE = 3;
const GRID_CELLS = GRID_SIZE * GRID_SIZE;
let taskDetailTrigger = null;
let installPrompt = null;

const state = {
  selectedDate: todayISO(),
  currentView: "tasks",
  selectedHistoryDate: "",
  selectedStatsDate: "",
  dayPlannerDismissedForDate: "",
  isTaskEntryComposing: false,
  editingTaskIndex: -1,
  selectedTaskDetail: null,
  movingTaskIndex: -1,
  lineClearPulse: [],
  lineClearTimer: 0,
  newTaskPulse: [],
  newTaskTimer: 0,
  toast: null,
  toastTimer: 0,
  shouldFocusTaskEntry: false,
  editingTemplateId: "",
  preferredSize: loadBoardSize(),
  days: loadDays(),
  templates: loadTemplates()
};

const elements = {
  homeStart: document.querySelector("#homeStart"),
  homeIntro: document.querySelector("#homeIntro"),
  homeSizeTitle: document.querySelector("#homeSizeTitle"),
  homeSizeHint: document.querySelector("#homeSizeHint"),
  homeProgress: document.querySelector("#homeProgress"),
  homePreview: document.querySelector("#homePreview"),
  homePreviewCaption: document.querySelector("#homePreviewCaption"),
  installButton: document.querySelector("#installButton"),
  historyDetail: document.querySelector("#historyDetail"),
  historyDetailClose: document.querySelector("#historyDetailClose"),
  historyDetailTitle: document.querySelector("#historyDetailTitle"),
  historyDetailMeta: document.querySelector("#historyDetailMeta"),
  historyDetailBoard: document.querySelector("#historyDetailBoard"),
  historyDetailList: document.querySelector("#historyDetailList"),
  taskDetail: document.querySelector("#taskDetail"),
  taskDetailClose: document.querySelector("#taskDetailClose"),
  taskDetailForm: document.querySelector("#taskDetailForm"),
  taskDetailEditor: document.querySelector("#taskDetailEditor"),
  taskDetailCancel: document.querySelector("#taskDetailCancel"),
  dayPlanner: document.querySelector("#dayPlanner"),
  dayPlannerClose: document.querySelector("#dayPlannerClose"),
  dayPlannerList: document.querySelector("#dayPlannerList"),
  grid: document.querySelector("#grid"),
  mobileProgressMeta: document.querySelector("#mobileProgressMeta"),
  mobileProgressSummary: document.querySelector("#mobileProgressSummary"),
  lineCollection: document.querySelector("#lineCollection"),
  lineHelp: document.querySelector("#lineHelp"),
  nextLineTask: document.querySelector("#nextLineTask"),
  boardOptions: document.querySelector("#boardOptions"),
  boardSizeLabel: document.querySelector("#boardSizeLabel"),
  progressMeta: document.querySelector("#progressMeta"),
  progressSummary: document.querySelector("#progressSummary"),
  progressDetail: document.querySelector("#progressDetail"),
  composer: document.querySelector(".composer"),
  openSlots: document.querySelector("#openSlots"),
  taskForm: document.querySelector("#taskForm"),
  taskFullState: document.querySelector("#taskFullState"),
  taskEntry: document.querySelector("#taskEntry"),
  taskSuggestions: document.querySelector("#taskSuggestions"),
  taskHint: document.querySelector("#taskHint"),
  taskHintTask: document.querySelector("#taskHintTask"),
  taskPlacement: document.querySelector("#taskPlacement"),
  templateForm: document.querySelector("#templateForm"),
  templateEntry: document.querySelector("#templateEntry"),
  templateList: document.querySelector("#templateList"),
  viewTabs: [...document.querySelectorAll(".view-tab")],
  viewPanels: [...document.querySelectorAll(".view-panel")],
  statsOverview: document.querySelector("#statsOverview"),
  statsChart: document.querySelector("#statsChart"),
  statsHistory: document.querySelector("#statsHistory"),
  toast: document.querySelector("#toast"),
  taskCardTemplate: document.querySelector("#taskCardTemplate")
};
elements.sizeButtons = [...document.querySelectorAll("[data-square-size]")];
elements.sizeHint = document.querySelector("#boardSizeHelp");

init();

function init() {
  ensureDay(state.selectedDate);
  state.currentView = getLaunchView(state.days, state.templates, window.location?.hash || "");
  elements.homeStart.addEventListener("click", startSquare);

  elements.historyDetailClose.addEventListener("click", closeHistoryDetail);
  elements.taskDetailClose.addEventListener("click", closeTaskDetail);
  elements.taskDetailCancel.addEventListener("click", closeTaskDetail);
  elements.taskDetailForm.addEventListener("submit", saveTaskDetail);
  elements.taskDetailEditor.addEventListener("input", () => {
    elements.taskDetailEditor.setCustomValidity("");
    if (state.selectedTaskDetail) state.selectedTaskDetail.text = elements.taskDetailEditor.value;
  });
  elements.dayPlannerClose.addEventListener("click", closeDayPlanner);
  elements.historyDetail.addEventListener("click", (event) => {
    if (event.target === elements.historyDetail) {
      closeHistoryDetail();
    }
  });
  elements.taskDetail.addEventListener("click", (event) => {
    if (event.target === elements.taskDetail) {
      closeTaskDetail();
    }
  });
  elements.dayPlanner.addEventListener("click", (event) => {
    if (event.target === elements.dayPlanner) {
      closeDayPlanner();
    }
  });
  elements.taskForm.addEventListener("submit", handleTaskSubmit);
  elements.taskEntry.addEventListener("input", handleTaskEntryInput);
  elements.taskEntry.addEventListener("compositionstart", () => {
    state.isTaskEntryComposing = true;
  });
  elements.taskEntry.addEventListener("compositionend", () => {
    state.isTaskEntryComposing = false;
    handleTaskEntryInput();
  });
  elements.taskEntry.addEventListener("keydown", handleTaskEntryKeydown);
  elements.templateForm.addEventListener("submit", handleTemplateSubmit);
  elements.sizeButtons.forEach((button) => {
    button.addEventListener("click", () => resizeSquare(Number(button.dataset.squareSize)));
  });
  elements.viewTabs.forEach((button) => {
    button.addEventListener("click", () => {
      navigateToView(button.dataset.view);
    });
  });
  elements.viewTabs.forEach((button, index) => {
    button.addEventListener("keydown", (event) => {
      const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? elements.viewTabs.length - 1
        : (index + (event.key === "ArrowRight" ? 1 : -1) + elements.viewTabs.length) % elements.viewTabs.length;
      navigateToView(elements.viewTabs[next].dataset.view);
      elements.viewTabs[next].focus();
    });
  });
  document.addEventListener("click", (event) => {
    if (!elements.boardOptions.contains(event.target)) elements.boardOptions.open = false;
  });
  document.addEventListener("keydown", handleGlobalKeydown);
  window.addEventListener("hashchange", () => {
    const view = Object.keys(VIEW_HASHES).find((key) => VIEW_HASHES[key] === window.location.hash);
    if (view) navigateToView(view);
  });
  window.addEventListener("focus", syncCurrentDay);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) syncCurrentDay();
  });
  window.setInterval(syncCurrentDay, 30000);
  setupInstall();
  registerServiceWorker();
  render();
}

function render() {
  const day = ensureDay(state.selectedDate);
  elements.grid.dataset.size = String(day.size);
  renderViewState();
  renderBoardSize(day);
  renderHome(day);
  renderGrid(day);
  renderComposer(day);
  renderStats();
  renderTemplates();
  renderHistoryDetail();
  renderTaskDetail();
  renderDayPlanner(day);
  renderToast();

  if (state.shouldFocusTaskEntry && !elements.taskEntry.disabled) {
    state.shouldFocusTaskEntry = false;
    window.requestAnimationFrame(() => {
      elements.taskEntry.focus();
    });
  }
}

function hasStartedSquare() {
  try {
    return localStorage.getItem(STARTED_KEY) === "1";
  } catch {
    return false;
  }
}

function getLaunchView(days, templates, hash = "") {
  const linkedView = Object.keys(VIEW_HASHES).find((key) => VIEW_HASHES[key] === hash);
  if (linkedView) return linkedView;
  const hasSavedWork = templates.length > 0 || Object.values(days).some((day) =>
    day.cells?.some((task) => task.text?.trim()) || day.completedTotal > 0 || day.linesClearedTotal > 0
  );
  return hasStartedSquare() || hasSavedWork ? "tasks" : "home";
}

function navigateToView(view) {
  if (!Object.hasOwn(VIEW_HASHES, view)) return;
  state.currentView = view;
  if (view === "tasks") {
    try { localStorage.setItem(STARTED_KEY, "1"); } catch { /* The square remains usable if storage is unavailable. */ }
  }
  window.history?.replaceState(null, "", VIEW_HASHES[view]);
  render();
}

function startSquare() {
  syncCurrentDay();
  navigateToView("tasks");
  window.requestAnimationFrame(() => {
    if (!elements.taskForm.hidden) elements.taskEntry.focus();
    else elements.grid.querySelector('.task-copy[tabindex="0"]')?.focus();
  });
}

function getHomePreview(day) {
  const tasks = normalizeTasks(day.cells, getDayCellCount(day));
  const isExample = !tasks.some((task) => task.text.trim());
  if (!isExample) return { tasks, isExample };
  const labels = ["Read", "Move", "Make"];
  return { isExample, tasks: tasks.map((task, index) => ({ ...task, text: index < day.size ? labels[index] : "", done: index < day.size })) };
}

function renderHome(day) {
  const hasTasks = day.cells.some((task) => task.text.trim());
  const returning = getLaunchView(state.days, state.templates) === "tasks";
  elements.homeIntro.textContent = hasTasks
    ? "Your tasks are saved. Open your square to keep collecting today's lines."
    : "Choose four or nine spaces. Add your tasks, then finish a row, column, or diagonal to collect a line.";
  elements.homeSizeTitle.textContent = hasTasks ? "Your square" : "Choose your square";
  elements.homeSizeHint.textContent = hasTasks
    ? "To change size, the square must be empty. Your current tasks stay in place."
    : "You can change the size while your square is empty.";
  elements.homeStart.innerHTML = `${returning ? "Open my square" : "Create my square"} <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>`;
  elements.homePreview.closest(".home-preview").classList.toggle("is-existing", hasTasks);
  elements.homeProgress.hidden = !hasTasks;
  elements.homeProgress.textContent = `Today · ${getTasksDoneCount(day)} of ${getDayCellCount(day)} tasks done · ${formatCountLabel(getLinesClearedCount(day), "line", "lines")}`;
  const { tasks, isExample } = getHomePreview(day);
  elements.homePreview.style.setProperty("--preview-size", day.size);
  elements.homePreview.dataset.size = String(day.size);
  elements.homePreview.innerHTML = "";
  tasks.forEach((task) => {
    const cell = document.createElement("div");
    cell.className = `home-preview-cell${task.done ? " is-done" : ""}${!task.text ? " is-empty" : ""}`;
    const text = document.createElement("span");
    text.textContent = task.text || "·";
    cell.appendChild(text);
    if (task.done) {
      const check = document.createElement("span");
      check.className = "home-preview-check";
      check.textContent = "✓";
      cell.appendChild(check);
    }
    elements.homePreview.appendChild(cell);
  });
  elements.homePreview.setAttribute("aria-label", isExample ? `Example ${day.size} by ${day.size} square with one completed row` : `Your ${day.size} by ${day.size} square`);
  elements.homePreviewCaption.textContent = isExample ? "An example: a completed row = one line." : "Your square, ready when you are.";
}

function renderViewState() {
  elements.viewTabs.forEach((button) => {
    const isActive = button.dataset.view === state.currentView;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", String(isActive));
    button.tabIndex = isActive ? 0 : -1;
  });

  elements.viewPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.viewPanel === state.currentView);
  });
}

function getDaySize(day) {
  return Number(day?.size) === 2 ? 2 : GRID_SIZE;
}

function getDayCellCount(day) {
  return getDaySize(day) ** 2;
}

function loadBoardSize() {
  try {
    return Number(localStorage.getItem(BOARD_SIZE_KEY)) === 2 ? 2 : GRID_SIZE;
  } catch {
    return GRID_SIZE;
  }
}

function renderBoardSize(day) {
  elements.boardSizeLabel.textContent = `${day.size}×${day.size}`;
  const occupied = day.cells.some((task) => task.text.trim());
  elements.sizeButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(Number(button.dataset.squareSize) === day.size));
    button.disabled = occupied;
    button.title = occupied ? "Change the size when your square is empty" : `Choose ${Number(button.dataset.squareSize) ** 2} tasks`;
  });
  elements.sizeHint.textContent = occupied
    ? "Change size when the square is empty. Completed tasks clear tomorrow."
    : "2×2: 4 tasks · 3×3: 9 tasks. Choose before adding tasks.";
}

function resizeSquare(size) {
  syncCurrentDay();
  if (size !== 2 && size !== 3) return false;
  const day = ensureDay(state.selectedDate);
  if (day.cells.some((task) => task.text.trim())) return false;
  elements.boardOptions.open = false;
  state.preferredSize = size;
  localStorage.setItem(BOARD_SIZE_KEY, String(size));
  updateDay(state.selectedDate, (draft) => {
    draft.size = size;
    draft.cells = buildTasks(size ** 2);
    draft.createdTotal = 0;
    refreshDayMetrics(draft);
  });
  render();
  return true;
}

function renderGrid(day) {
  elements.grid.innerHTML = "";
  const nextLine = getLineProgress(day).next;
  const recommendation = getRecommendedTask(day);
  const tasks = normalizeTasks(day.cells, getDayCellCount(day));
  const hasActiveTasks = tasks.some((task) => task.text.trim());

  tasks.forEach((task, index) => {
    const node = elements.taskCardTemplate.content.firstElementChild.cloneNode(true);
    const checkbox = node.querySelector(".task-check");
    const checkmark = node.querySelector(".checkmark");
    const doneBadge = node.querySelector(".task-done-badge");
    const deleteButton = node.querySelector(".task-delete-button");
    const completeButton = node.querySelector(".task-complete-button");
    const taskCopy = node.querySelector(".task-copy");
    const textDisplay = node.querySelector(".task-text-display");
    const textEditor = node.querySelector(".task-text-editor");
    const column = index % day.size;
    const row = Math.floor(index / day.size);
    const isMoveTarget = state.movingTaskIndex !== -1 && !task.text.trim();
    const isRecommended = recommendation?.index === index;
    const hasText = Boolean(task.text.trim());
    const isEditing = state.editingTaskIndex === index;

    if (column === day.size - 1) {
      node.classList.add("edge-right");
    }

    if (row === day.size - 1) {
      node.classList.add("edge-bottom");
    }

    if (state.lineClearPulse.includes(index)) {
      node.classList.add("cell-cleared");
    }

    if (state.newTaskPulse.includes(index)) {
      node.classList.add("cell-added");
    }

    node.classList.toggle("is-empty", !task.text.trim());
    node.classList.toggle("is-done", task.done && task.text.trim());
    node.classList.toggle("is-suggested", isMoveTarget);
    node.classList.toggle("is-recommended", isRecommended);
    node.classList.toggle("is-next-line", Boolean(nextLine?.completed && nextLine.indexes.includes(index) && !task.done));
    node.classList.toggle("is-editing", isEditing);
    node.dataset.cellLabel = formatCellLabel(index, day.size);
    node.dataset.cellIndex = String(index);

    checkbox.checked = task.done;
    checkbox.id = `task-check-${index}`;
    checkbox.disabled = !hasText;
    checkbox.tabIndex = -1;
    checkbox.setAttribute("aria-label", hasText ? `Mark "${task.text}" as done` : `Task ${index + 1}: completed`);
    checkmark.setAttribute("for", checkbox.id);

    deleteButton.hidden = !hasText;
    deleteButton.disabled = !hasText || task.done;
    deleteButton.setAttribute("aria-label", `Delete task: ${task.text}`);
    deleteButton.title = task.done ? "This space opens tomorrow" : "Delete task";
    deleteButton.addEventListener("click", (event) => {
      event.stopPropagation();
      deleteTask(index);
    });
    completeButton.hidden = !hasText;
    completeButton.disabled = !hasText;
    completeButton.setAttribute("aria-pressed", String(Boolean(task.done)));
    completeButton.setAttribute("aria-label", `${task.done ? "Undo completion" : "Mark done"}: ${task.text}`);
    completeButton.title = isRecommended
      ? `Complete this task to collect ${formatCountLabel(recommendation.weight, "line", "lines")}`
      : task.done ? "Mark unfinished" : "Mark done";
    completeButton.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleTaskDone(index, !task.done);
      elements.grid.querySelector(`[data-cell-index="${index}"] .task-complete-button`)?.focus();
    });
    taskCopy.tabIndex = hasText ? 0 : -1;
    taskCopy.setAttribute("role", "button");
    taskCopy.setAttribute("aria-label", hasText ? `Open task: ${task.text}` : `Task ${index + 1}`);
    textDisplay.textContent = task.text;
    textDisplay.title = task.text;
    textDisplay.hidden = isEditing || !hasText;
    textEditor.value = task.text;
    textEditor.title = task.text;
    textEditor.disabled = !hasText;
    textEditor.hidden = !isEditing;
    textEditor.readOnly = !isEditing;
    textEditor.setAttribute("aria-label", hasText ? `Edit task: ${task.text}` : `Task ${index + 1}: text`);
    doneBadge.hidden = !(task.done && hasText);

    checkbox.addEventListener("change", () => {
      toggleTaskDone(index, checkbox.checked);
    });

    taskCopy.addEventListener("keydown", (event) => {
      if ((event.key === "Enter" || event.key === " ") && hasText && state.movingTaskIndex === -1 && !isEditing) {
        event.preventDefault();
        openTaskDetail(task.text, taskCopy, index);
      }
    });

    textEditor.addEventListener("blur", () => {
      if (!isEditing) {
        return;
      }

      state.editingTaskIndex = -1;
      commitTaskText(index, task.text, textEditor.value);
    });

    textEditor.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        textEditor.blur();
      }

      if (event.key === "Escape") {
        textEditor.value = task.text;
        state.editingTaskIndex = -1;
        textEditor.blur();
      }
    });

    node.addEventListener("click", (event) => {
      if (state.movingTaskIndex !== -1 && !task.text.trim()) {
        event.preventDefault();
        moveTaskToIndex(index);
        return;
      }

      if (
        hasText
        && !isEditing
        && state.movingTaskIndex === -1
        && event.target !== checkbox
        && event.target !== checkmark
        && event.target !== textEditor
        && !deleteButton.contains(event.target)
        && event.target !== completeButton
      ) {
        openTaskDetail(task.text, taskCopy, index);
      }
    });

    elements.grid.appendChild(node);
  });

  elements.grid.classList.toggle("line-cleared", state.lineClearPulse.length > 0);
  elements.grid.classList.toggle("selection-active", state.movingTaskIndex !== -1);

  if (!hasActiveTasks) {
    const empty = document.createElement("div");
    empty.className = "grid-empty-state";
    empty.innerHTML = `
      <strong>Add your first task</strong>
      <span>${day.size === 2 ? "Two" : "Three"} completed tasks in a row make a line.</span>
    `;
    elements.grid.appendChild(empty);
  }
}

function syncCurrentDay() {
  const date = todayISO();
  if (state.selectedDate === date) return false;
  state.selectedDate = date;
  state.editingTaskIndex = -1;
  state.movingTaskIndex = -1;
  state.selectedTaskDetail = null;
  state.lineClearPulse = [];
  state.newTaskPulse = [];
  render();
  return true;
}

function renderComposer(day) {
  const openSlots = countOpenSlots(day);
  const tasksDone = getTasksDoneCount(day);
  const linesCleared = getLinesClearedCount(day);
  const recommendation = getRecommendedTask(day);
  const isFull = openSlots === 0;
  const movingTask = state.movingTaskIndex !== -1 ? normalizeTasks(day.cells, getDayCellCount(day))[state.movingTaskIndex] : null;
  const progress = getProgressCopy(tasksDone, linesCleared, recommendation, getDayCellCount(day));

  elements.progressMeta.textContent = progress.meta;
  elements.progressSummary.textContent = progress.summary;
  elements.mobileProgressMeta.textContent = progress.meta;
  elements.mobileProgressSummary.innerHTML = `<span class="line-count">${linesCleared}</span><span class="line-count-label">${linesCleared === 1 ? "line" : "lines"}<br>today</span>`;
  renderLineCollection(day);
  elements.progressDetail.textContent = isFull ? "" : progress.detail;
  elements.openSlots.textContent = `${openSlots} open ${openSlots === 1 ? "cell" : "cells"}`;
  elements.taskEntry.disabled = state.movingTaskIndex !== -1;
  elements.taskForm.querySelector(".task-submit").disabled = state.movingTaskIndex !== -1;
  elements.taskEntry.placeholder = isFull ? "Square is full" : "What will you do?";
  elements.composer.classList.toggle("is-compact-disabled", isFull);
  elements.taskForm.hidden = isFull;
  elements.taskFullState.hidden = !isFull;
  elements.openSlots.hidden = isFull;
  elements.taskHint.textContent = state.movingTaskIndex !== -1
    ? "Choose a new space"
    : isFull
      ? ""
      : "Tasks go into an available space.";
  elements.taskHintTask.textContent = state.movingTaskIndex !== -1
    ? movingTask?.text || ""
    : "";

  renderTaskSuggestions(getTypedTaskQuery());
  renderMoveState(day);
}

function getLineProgress(day) {
  const size = getDaySize(day);
  const cells = normalizeTasks(day.cells, size ** 2);
  const lines = buildLineDefinitions(size).map((line) => {
    const completed = line.indexes.filter((index) => cells[index].text.trim() && cells[index].done).length;
    const empty = line.indexes.filter((index) => !cells[index].text.trim()).length;
    const [kind, number] = line.key.split("-");
    const label = kind === "row" ? `Row ${Number(number) + 1}` : kind === "col" ? `Column ${Number(number) + 1}`
      : number === "main" ? "Downward diagonal" : "Upward diagonal";
    return { ...line, label, completed, empty, remaining: size - completed };
  });
  const recommendation = getRecommendedTask(day);
  const next = lines.filter((line) => !line.empty && line.remaining > 0)
    .sort((a, b) => a.remaining - b.remaining
      || Number(Boolean(recommendation && b.indexes.includes(recommendation.index))) - Number(Boolean(recommendation && a.indexes.includes(recommendation.index))))[0] || null;
  return { lines, next, recommendation, collected: lines.filter((line) => !line.remaining).length };
}

function renderLineCollection(day) {
  const { lines, next, recommendation, collected } = getLineProgress(day);
  elements.lineCollection.style.setProperty("--line-count", lines.length);
  elements.lineCollection.style.setProperty("--mobile-line-columns", lines.length / 2);
  elements.lineCollection.innerHTML = lines.map((line) => {
    const complete = line.remaining === 0;
    const angle = line.key.startsWith("col") ? 90 : line.key === "diag-main" ? 45 : line.key === "diag-anti" ? -45 : 0;
    const dots = line.indexes.map((index, position) => {
      const done = day.cells[index].text.trim() && day.cells[index].done;
      return `<circle cx="${5 + position * (16 / (day.size - 1))}" cy="12" r="2.4" class="${done ? "filled" : ""}"/>`;
    }).join("");
    return `<span class="line-token${complete ? " is-collected" : ""}${next?.key === line.key ? " is-next" : ""}" role="listitem" aria-label="${line.label}: ${line.completed} of ${day.size} tasks completed" title="${line.label}: ${line.completed}/${day.size}"><svg viewBox="0 0 26 24" aria-hidden="true"><g transform="rotate(${angle} 13 12)"><path d="M5 12h16"/>${dots}</g></svg></span>`;
  }).join("");
  elements.lineCollection.setAttribute("aria-label", `${collected} of ${lines.length} lines collected today`);
  const allCollected = collected === lines.length;
  elements.lineHelp.textContent = allCollected ? "Every line. A full square."
    : recommendation ? `One task → ${formatCountLabel(recommendation.weight, "new line", "new lines")}`
    : next ? `${formatCountLabel(next.remaining, "task", "tasks")} to your ${collected ? "next" : "first"} line`
    : collected ? "There are more lines to collect."
    : "Your first line starts here.";
  elements.nextLineTask.textContent = allCollected ? "You made space for what matters."
    : recommendation ? recommendation.text
    : next ? next.completed ? "The closest line is highlighted on your square." : "Pick a row, column, or diagonal."
    : "Finish a row, column, or diagonal.";
  elements.nextLineTask.title = recommendation?.text || "";
  elements.lineHelp.classList.toggle("is-close", Boolean(recommendation));
  elements.mobileProgressSummary.classList.toggle("is-celebrating", state.lineClearPulse.length > 0);
}

function renderMoveState(day) {
  elements.taskPlacement.innerHTML = "";
  elements.taskPlacement.classList.toggle("visible", state.movingTaskIndex !== -1);

  if (state.movingTaskIndex === -1 || countOpenSlots(day) === 0) {
    return;
  }

  const bar = document.createElement("div");
  bar.className = "move-task-bar";

  const copy = document.createElement("p");
  copy.className = "move-task-copy";
  copy.textContent = "Choose an open cell or cancel.";

  const cancelButton = document.createElement("button");
  cancelButton.className = "move-task-cancel";
  cancelButton.type = "button";
  cancelButton.textContent = "CANCEL";
  cancelButton.addEventListener("click", cancelMoveTask);

  bar.append(copy, cancelButton);
  elements.taskPlacement.appendChild(bar);
}

function renderStats() {
  renderStatsOverview();
  renderStatsChart();
  renderStatsHistory();
}

function renderStatsOverview() {
  elements.statsOverview.innerHTML = "";

  const summaries = [
    { label: "Lines collected", value: countTotalLinesCleared(), tone: "is-primary", aria: formatCountLabel(countTotalLinesCleared(), "line", "lines") },
    { label: "Days with a line", value: countDaysWon(), tone: "is-secondary", aria: formatCountLabel(countDaysWon(), "day", "days") },
    { label: "Tasks done", value: countTotalTasksDone(), tone: "is-tertiary", aria: formatCountLabel(countTotalTasksDone(), "task", "tasks") }
  ];

  summaries.forEach((summary) => {
    const card = document.createElement("article");
    card.className = `stats-summary-card ${summary.tone}`;
    card.setAttribute("aria-label", `${summary.label}: ${summary.aria}`);
    const label = document.createElement("span");
    label.textContent = summary.label;
    const value = document.createElement("strong");
    value.textContent = String(summary.value);
    card.append(label, value);
    elements.statsOverview.appendChild(card);
  });
}

function renderStatsChart() {
  elements.statsChart.innerHTML = "";
  const points = [];
  const monthNames = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

  for (let offset = HISTORY_RETENTION_DAYS - 1; offset >= 0; offset -= 1) {
    const date = shiftISODate(todayISO(), -offset);
    const day = ensureHistoricalDay(date);
    points.push({
      date,
      tasksDone: getTasksDoneCount(day),
      linesCleared: getLinesClearedCount(day),
      won: Boolean(day && getLinesClearedCount(day) > 0)
    });
  }

  const selectedDate = resolveSelectedStatsDate(points);

  if (points.every((point) => point.tasksDone === 0)) {
    const empty = document.createElement("div");
    empty.className = "stats-chart-empty";
    empty.innerHTML = "<strong>No activity yet</strong><span>Complete your first task to start the chart.</span>";
    elements.statsChart.appendChild(empty);
    elements.statsChart.setAttribute("role", "img");
    elements.statsChart.setAttribute("aria-label", "No activity yet");
    return;
  }

  const maxCount = Math.max(1, ...points.map((point) => point.linesCleared));
  const chartWidth = 640;
  const chartHeight = 170;
  const padding = { top: 18, right: 10, bottom: 30, left: 10 };
  const plotWidth = chartWidth - padding.left - padding.right;
  const plotHeight = chartHeight - padding.top - padding.bottom;
  const stepX = points.length > 1 ? plotWidth / (points.length - 1) : plotWidth;

  const coordinates = points.map((point, index) => {
    const ratio = point.linesCleared / maxCount;
    const x = padding.left + (stepX * index);
    const y = padding.top + (plotHeight - (ratio * plotHeight));
    return { ...point, x, y };
  });

  const linePath = coordinates
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(" ");
  const areaPath = `${linePath} L ${coordinates[coordinates.length - 1].x.toFixed(2)} ${(padding.top + plotHeight).toFixed(2)} L ${coordinates[0].x.toFixed(2)} ${(padding.top + plotHeight).toFixed(2)} Z`;
  const labelIndexes = new Set([
    0,
    points.length - 1,
    points.findIndex((point) => point.linesCleared === maxCount),
    points.findIndex((point) => point.date === selectedDate)
  ]);
  const weekSeparators = [];

  for (let index = 6; index < coordinates.length - 1; index += 7) {
    weekSeparators.push(coordinates[index].x + (stepX / 2));
  }

  const monthSegments = [];

  coordinates.forEach((point, index) => {
    const monthIndex = Number(point.date.slice(5, 7)) - 1;
    const lastSegment = monthSegments[monthSegments.length - 1];

    if (!lastSegment || lastSegment.monthIndex !== monthIndex) {
      monthSegments.push({ monthIndex, start: index, end: index });
      return;
    }

    lastSegment.end = index;
  });

  const svg = `
    <svg class="stats-chart-svg" viewBox="0 0 ${chartWidth} ${chartHeight}" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="statsAreaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgba(46, 88, 67, 0.18)"></stop>
          <stop offset="100%" stop-color="rgba(46, 88, 67, 0.01)"></stop>
        </linearGradient>
      </defs>
      <line x1="${padding.left}" y1="${(padding.top + plotHeight).toFixed(2)}" x2="${(padding.left + plotWidth).toFixed(2)}" y2="${(padding.top + plotHeight).toFixed(2)}" class="stats-chart-baseline"></line>
      ${weekSeparators.map((x) => `
        <line x1="${x.toFixed(2)}" y1="${padding.top}" x2="${x.toFixed(2)}" y2="${(padding.top + plotHeight).toFixed(2)}" class="stats-chart-weekline"></line>
      `).join("")}
      <path d="${areaPath}" class="stats-chart-area"></path>
      <path d="${linePath}" class="stats-chart-line"></path>
      ${coordinates.map((point, index) => `
        <g class="stats-chart-point${point.date === todayISO() ? " today" : ""}${point.won ? " won" : ""}${point.date === selectedDate ? " selected" : ""}">
          ${labelIndexes.has(index) ? `<text x="${point.x.toFixed(2)}" y="${Math.max(14, point.y - 10).toFixed(2)}" class="stats-chart-label">${point.linesCleared}</text>` : ""}
          ${point.date === selectedDate ? `<circle cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="11" class="stats-chart-selected-ring"></circle>` : ""}
          <circle cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="${point.date === todayISO() ? 5.5 : 4.5}" class="stats-chart-dot"></circle>
          ${point.won ? `<circle cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" r="2.1" class="stats-chart-win-dot"></circle>` : ""}
          <title>${formatShortDate(point.date)}: ${formatCountLabel(point.linesCleared, "line", "lines")}</title>
        </g>
      `).join("")}
      ${monthSegments.map((segment) => {
        const startX = coordinates[segment.start].x;
        const endX = coordinates[segment.end].x;
        const centerX = (startX + endX) / 2;
        return `<text x="${centerX.toFixed(2)}" y="${(chartHeight - 8).toFixed(2)}" class="stats-chart-month">${monthNames[segment.monthIndex]}</text>`;
      }).join("")}
    </svg>
  `;

  const selectedPoint = points.find((point) => point.date === selectedDate) || points[points.length - 1];
  const selectedTooltip = `
    <div class="stats-chart-tooltip" aria-live="polite">
      <strong>${formatShortDate(selectedPoint.date)}</strong>
      <span>${formatCountLabel(selectedPoint.linesCleared, "line", "lines")}</span>
    </div>
  `;

  elements.statsChart.innerHTML = `
    <div class="stats-chart-frame">
      ${selectedTooltip}
      ${svg}
    </div>
  `;
  elements.statsChart.setAttribute("role", "img");
  elements.statsChart.setAttribute("aria-label", `Lines collected over the last 21 days. ${formatCountLabel(points.reduce((total, point) => total + point.linesCleared, 0), "line", "lines")} in total. Daily details are available in Recent days.`);
}

function renderStatsHistory() {
  elements.statsHistory.innerHTML = "";
  const points = [];

  for (let offset = 0; offset < HISTORY_RETENTION_DAYS; offset += 1) {
    const date = shiftISODate(todayISO(), -offset);
    const day = ensureHistoricalDay(date);
    points.push({
      date,
      day,
      tasksDone: getTasksDoneCount(day),
      linesCleared: getLinesClearedCount(day)
    });
  }

  const selectedDate = resolveSelectedStatsDate(points.map((point) => ({
    date: point.date,
    tasksDone: point.tasksDone,
    linesCleared: point.linesCleared
  })));

  points.forEach(({ date, day, tasksDone, linesCleared }) => {
    const hasActivity = tasksDone > 0 || linesCleared > 0;
    if (!hasActivity) return;
    const item = document.createElement("button");
    item.type = "button";
    item.className = `history-item${date === selectedDate ? " selected" : ""}`;
    item.dataset.historyDate = date;

    const title = document.createElement("strong");
    title.textContent = formatShortDate(date);
    const meta = document.createElement("span");
    meta.textContent = `${formatCountLabel(linesCleared, "line", "lines")} · ${formatCountLabel(tasksDone, "task", "tasks")}`;

    item.append(title, meta);
    item.setAttribute("aria-label", `${formatAccessibleDate(date)}: ${meta.textContent}`);
    item.addEventListener("click", () => {
      state.selectedStatsDate = date;
      openHistoryDetail(date);
    });

    elements.statsHistory.appendChild(item);
  });
  if (!elements.statsHistory.children.length) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = "Your completed tasks and collected lines will appear here.";
    elements.statsHistory.appendChild(empty);
  }
}

function renderHistoryDetail() {
  const isVisible = Boolean(state.selectedHistoryDate);
  elements.historyDetail.classList.toggle("visible", isVisible);
  elements.historyDetail.setAttribute("aria-hidden", String(!isVisible));

  if (!isVisible) {
    elements.historyDetailBoard.innerHTML = "";
    elements.historyDetailList.innerHTML = "";
    elements.historyDetailMeta.textContent = "";
    return;
  }

  const date = state.selectedHistoryDate;
  const day = ensureHistoricalDay(date);
  const tasksDone = getTasksDoneCount(day);
  const linesCleared = getLinesClearedCount(day);
  const closedTasks = getClosedTasksForDay(day);
  state.selectedStatsDate = date;

  elements.historyDetailTitle.textContent = formatAccessibleDate(date);
  elements.historyDetailMeta.textContent = day && linesCleared > 0
    ? `${formatCountLabel(tasksDone, "task", "tasks")} done · ${formatCountLabel(linesCleared, "line", "lines")} · DAY WON`
    : `${formatCountLabel(tasksDone, "task", "tasks")} done · ${formatCountLabel(linesCleared, "line", "lines")}`;

  renderHistoryBoard(day);
  elements.historyDetailList.innerHTML = "";

  const status = document.createElement("p");
  status.className = "history-detail-status";
  status.textContent = linesCleared > 0
    ? `DAY WON · ${formatCountLabel(linesCleared, "line", "lines")}`
    : "";

  if (linesCleared > 0) {
    elements.historyDetailList.appendChild(status);
  }

  const listTitle = document.createElement("h4");
  listTitle.className = "history-detail-section-title";
  listTitle.textContent = "COMPLETED TASKS";
  elements.historyDetailList.appendChild(listTitle);

  if (!closedTasks.length) {
    const empty = document.createElement("p");
    empty.className = "history-detail-empty";
    empty.textContent = "No completed tasks for this day yet.";
    elements.historyDetailList.appendChild(empty);
    return;
  }

  closedTasks.forEach((task, index) => {
    const item = document.createElement("article");
    item.className = "history-detail-item";
    const number = document.createElement("span");
    number.textContent = String(index + 1);
    const text = document.createElement("p");
    text.textContent = task.text;
    item.append(number, text);
    elements.historyDetailList.appendChild(item);
  });
}

function renderTaskDetail() {
  const isVisible = Boolean(state.selectedTaskDetail);
  elements.taskDetail.hidden = !isVisible;
  elements.taskDetail.classList.toggle("visible", isVisible);
  elements.taskDetail.setAttribute("aria-hidden", String(!isVisible));
  if (isVisible) elements.taskDetailEditor.value = state.selectedTaskDetail.text;
}

function renderHistoryBoard(day) {
  elements.historyDetailBoard.innerHTML = "";

  const boardTitle = document.createElement("h4");
  boardTitle.className = "history-detail-section-title";
  boardTitle.textContent = "DAY VIEW";

  const board = document.createElement("div");
  board.className = "history-board";
  board.dataset.size = String(getDaySize(day));

  normalizeTasks(day?.cells, getDayCellCount(day)).forEach((task, index) => {
    const cell = document.createElement("div");
    cell.className = "history-board-cell";
    cell.classList.toggle("is-done", task.done && task.text.trim());
    cell.classList.toggle("is-empty", !task.text.trim());
    cell.textContent = task.text || " ";
    cell.setAttribute("data-cell", formatCellLabel(index, day.size));
    board.appendChild(cell);
  });

  elements.historyDetailBoard.append(boardTitle, board);
}

function renderDayPlanner(day) {
  const prompt = day.carryoverPrompt;
  const isVisible = Boolean(prompt?.tasks?.length) && state.dayPlannerDismissedForDate !== state.selectedDate;
  elements.dayPlanner.hidden = !isVisible;
  elements.dayPlanner.classList.toggle("visible", isVisible);
  elements.dayPlanner.setAttribute("aria-hidden", String(!isVisible));
  elements.dayPlannerList.innerHTML = "";

  if (!isVisible) {
    return;
  }

  prompt.tasks.forEach((task) => {
    const item = document.createElement("article");
    item.className = "planner-item";
    const title = document.createElement("p");
    title.className = "planner-task";
    title.textContent = task.text;

    const actions = document.createElement("div");
    actions.className = "planner-actions";

    const move = document.createElement("button");
    move.type = "button";
    move.className = "planner-primary";
    move.textContent = "MOVE TO TODAY";
    move.addEventListener("click", () => {
      resolveCarryoverTask(task.id, "move");
    });

    const save = document.createElement("button");
    save.type = "button";
    save.className = "planner-secondary";
    save.textContent = "SAVE TO LIBRARY";
    save.addEventListener("click", () => {
      resolveCarryoverTask(task.id, "save");
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "planner-tertiary";
    remove.textContent = "REMOVE";
    remove.addEventListener("click", () => {
      resolveCarryoverTask(task.id, "remove");
    });

    actions.append(move, save, remove);
    item.append(title, actions);
    elements.dayPlannerList.appendChild(item);
  });
}

function renderToast() {
  const isVisible = Boolean(state.toast);
  elements.toast.hidden = !isVisible;
  elements.toast.classList.toggle("visible", isVisible);

  if (!isVisible) {
    elements.toast.innerHTML = "";
    return;
  }

  elements.toast.innerHTML = "";
  const title = document.createElement("strong");
  title.textContent = state.toast.title;
  elements.toast.appendChild(title);

  if (state.toast.detail) {
    const detail = document.createElement("span");
    detail.textContent = state.toast.detail;
    elements.toast.appendChild(detail);
  }

  if (state.toast.actionLabel && typeof state.toast.onAction === "function") {
    const action = document.createElement("button");
    action.type = "button";
    action.className = "toast-action";
    action.textContent = state.toast.actionLabel;
    action.addEventListener("click", () => {
      state.toast.onAction();
    });
    elements.toast.appendChild(action);
  }
}

function handleTaskSubmit(event) {
  event.preventDefault();
  const text = elements.taskEntry.value.trim();

  if (!text) {
    return;
  }

  addTaskToRandomCell(text, { source: "input", clearEntry: true });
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
    state.templates = [{ id: crypto.randomUUID(), text }, ...state.templates];
    saveTemplates();
  }

  elements.templateEntry.value = "";
  renderTemplates();
}

function handleTaskEntryInput(event) {
  const typedQuery = getTypedTaskQuery();
  const topMatch = getTopTemplateMatch(typedQuery);

  if (
    shouldInlineAutocompleteTaskEntry(event) &&
    typedQuery.trim() &&
    topMatch &&
    topMatch.text.length > typedQuery.length
  ) {
    elements.taskEntry.value = topMatch.text;
    elements.taskEntry.setSelectionRange(typedQuery.length, topMatch.text.length);
  }

  renderTaskSuggestions(typedQuery);
}

function handleTaskEntryKeydown(event) {
  const typedQuery = getTypedTaskQuery().trim();
  const topMatch = getTopTemplateMatch(typedQuery);

  if (!typedQuery || !topMatch) {
    return;
  }

  if (event.key === "Tab" && !event.shiftKey && topMatch.text.length > typedQuery.length) {
    event.preventDefault();
    acceptTaskSuggestion(topMatch.text);
  }
}

function handleGlobalKeydown(event) {
  if (event.key === "Tab" && state.selectedTaskDetail) {
    const controls = [...elements.taskDetail.querySelectorAll("button, textarea")].filter((control) => !control.disabled);
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
    return;
  }
  if (event.key !== "Escape") {
    return;
  }

  if (state.selectedHistoryDate) {
    closeHistoryDetail();
    return;
  }

  if (state.selectedTaskDetail) {
    closeTaskDetail();
    return;
  }
  if (elements.boardOptions.open) {
    elements.boardOptions.open = false;
    elements.boardOptions.querySelector("summary").focus();
    return;
  }

  if (!elements.dayPlanner.hidden) {
    closeDayPlanner();
    return;
  }

  if (state.movingTaskIndex !== -1) {
    cancelMoveTask();
  }
}

function addTaskToRandomCell(text, { source = "input", clearEntry = false } = {}) {
  syncCurrentDay();
  const day = ensureDay(state.selectedDate);
  const openIndexes = getOpenCellIndexes(day.cells);

  if (!openIndexes.length) {
    if (source === "template") {
      showToast("SQUARE IS FULL");
    }
    render();
    return;
  }

  const index = openIndexes.length === 1
    ? openIndexes[0]
    : openIndexes[Math.floor(Math.random() * openIndexes.length)];

  if (clearEntry) {
    elements.taskEntry.value = "";
    renderTaskSuggestions("");
  }

  updateDay(state.selectedDate, (draft) => {
    const nextCells = normalizeTasks(draft.cells, getDayCellCount(draft));
    nextCells[index] = { id: crypto.randomUUID(), text, done: false };
    draft.cells = nextCells;
    draft.createdTotal += 1;
    refreshDayMetrics(draft);
  });

  triggerNewTaskFeedback(index);

  if (source === "template") {
    showToast("ADDED TO SQUARE");
  }

  if (source === "input") {
    queueTaskEntryFocus();
  }

  render();
}

function startMoveTask(index) {
  const day = ensureDay(state.selectedDate);
  const cells = normalizeTasks(day.cells, getDayCellCount(day));

  if (!cells[index]?.text?.trim() || countOpenSlots(day) === 0) {
    return;
  }

  state.movingTaskIndex = index;
  render();
}

function cancelMoveTask() {
  state.movingTaskIndex = -1;
  queueTaskEntryFocus();
  render();
}

function moveTaskToIndex(nextIndex) {
  if (state.movingTaskIndex === -1 || state.movingTaskIndex === nextIndex) {
    return;
  }

  const day = ensureDay(state.selectedDate);
  const cells = normalizeTasks(day.cells, getDayCellCount(day));
  const previousIndex = state.movingTaskIndex;
  const previous = cells[previousIndex];

  if (!previous?.text?.trim() || cells[nextIndex]?.text?.trim()) {
    return;
  }

  updateDay(state.selectedDate, (draft) => {
    const nextCells = normalizeTasks(draft.cells, getDayCellCount(draft));
    nextCells[nextIndex] = { ...previous };
    nextCells[previousIndex] = emptyTask();
    draft.cells = nextCells;
    refreshDayMetrics(draft);
  });

  state.movingTaskIndex = -1;
  render();
}

function useTemplate(template) {
  state.currentView = "tasks";
  window.history?.replaceState(null, "", VIEW_HASHES.tasks);
  addTaskToRandomCell(template.text, { source: "template" });
}

function toggleTaskDone(index, done) {
  if (syncCurrentDay()) return;
  let gainedLines = [];
  let wonNow = false;

  updateDay(state.selectedDate, (day) => {
    const cells = normalizeTasks(day.cells, getDayCellCount(day));
    const previous = cells[index];

    if (!previous.text.trim()) {
      return;
    }

    const previousLineKeys = new Set(day.clearedLineKeys || []);
    cells[index] = { ...previous, done };
    day.cells = cells;
    refreshDayMetrics(day);

    const nextLineKeys = new Set(day.clearedLineKeys || []);
    gainedLines = [...nextLineKeys].filter((key) => !previousLineKeys.has(key));
    wonNow = !day.everWon && nextLineKeys.size > 0;
    day.everWon = Boolean(day.everWon || nextLineKeys.size > 0);
  });

  if (gainedLines.length) {
    triggerLineClearFeedback(flattenLineIndexes(gainedLines, getDaySize(ensureDay(state.selectedDate))), gainedLines.length, wonNow);
  }

  render();
}

function commitTaskText(index, previousText, nextText) {
  if (syncCurrentDay()) return;
  if (ensureDay(state.selectedDate).cells[index]?.done && !nextText.trim()) return;
  const normalizedPrevious = previousText.trim();
  const normalizedNext = nextText.trim();

  if (normalizedPrevious === normalizedNext) {
    return;
  }

  updateDay(state.selectedDate, (day) => {
    const cells = normalizeTasks(day.cells, getDayCellCount(day));
    const previous = cells[index];

    if (!previous.text.trim()) {
      return;
    }

    if (!normalizedNext) {
      cells[index] = emptyTask();
      day.cells = cells;
      refreshDayMetrics(day);
      return;
    }

    cells[index] = { ...previous, text: normalizedNext };
    day.cells = cells;
    refreshDayMetrics(day);
  });

  render();
}

function deleteTask(index) {
  if (syncCurrentDay()) return;
  const day = ensureDay(state.selectedDate);
  if (!Number.isInteger(index) || index < 0 || index >= getDayCellCount(day)) {
    return;
  }

  const previous = normalizeTasks(day.cells, getDayCellCount(day))[index];

  if (!previous.text.trim()) {
    return;
  }

  if (previous.done) {
    showToast("This space opens tomorrow", "Completed tasks stay on today's board.");
    return;
  }

  updateDay(state.selectedDate, (day) => {
    const cells = normalizeTasks(day.cells, getDayCellCount(day));
    cells[index] = emptyTask();
    day.cells = cells;
    refreshDayMetrics(day);
  });

  state.toast = null;
  if (state.toastTimer) {
    window.clearTimeout(state.toastTimer);
    state.toastTimer = 0;
  }
  queueTaskEntryFocus();
  render();
}

function renderTemplates() {
  elements.templateList.innerHTML = "";

  if (!state.templates.length) {
    const empty = document.createElement("p");
    empty.className = "template-empty";
    empty.innerHTML = "<strong>A little less typing next time.</strong><span>Save a task above, then add it to your square whenever you need it.</span>";
    elements.templateList.appendChild(empty);
    return;
  }

  state.templates.forEach((template) => {
    const item = document.createElement("article");
    item.className = "template-item";
    const editing = state.editingTemplateId === template.id;

    const field = editing
      ? buildTemplateEditor(template)
      : buildTemplateLabel(template);
    const actions = buildTemplateActions(template, editing);

    item.append(field, actions);

    elements.templateList.appendChild(item);
  });
}

function buildTemplateLabel(template) {
  const label = document.createElement("p");
  label.textContent = template.text;
  return label;
}

function buildTemplateEditor(template) {
  const input = document.createElement("input");
  input.className = "template-edit-entry";
  input.type = "text";
  input.maxLength = 120;
  input.value = template.text;

  input.addEventListener("blur", () => {
    saveTemplateEdit(template.id, input.value);
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      input.blur();
    }

    if (event.key === "Escape") {
      state.editingTemplateId = "";
      renderTemplates();
    }
  });

  window.requestAnimationFrame(() => {
    input.focus();
    input.select();
  });

  return input;
}

function buildTemplateActions(template, editing) {
  const actions = document.createElement("div");
  actions.className = "template-actions";

  const addButton = document.createElement("button");
  addButton.className = "template-use";
  addButton.type = "button";
  addButton.textContent = "Add to square";
  addButton.addEventListener("click", () => {
    useTemplate(template);
  });

  const editButton = document.createElement("button");
  editButton.className = "template-edit";
  editButton.type = "button";
  editButton.setAttribute("aria-label", "Edit typical task");
  editButton.textContent = editing ? "Done" : "Edit";
  editButton.addEventListener("click", () => {
    if (editing) {
      state.editingTemplateId = "";
      renderTemplates();
      return;
    }

    state.editingTemplateId = template.id;
    renderTemplates();
  });

  const removeButton = document.createElement("button");
  removeButton.className = "template-remove";
  removeButton.type = "button";
  removeButton.setAttribute("aria-label", "Delete typical task");
  removeButton.textContent = "Delete";
  removeButton.addEventListener("click", () => {
    removeTemplate(template.id);
  });

  actions.append(addButton, editButton, removeButton);
  return actions;
}

function saveTemplateEdit(id, nextText) {
  const trimmed = nextText.trim();

  if (!trimmed) {
    state.editingTemplateId = "";
    renderTemplates();
    return;
  }

  state.templates = normalizeTemplates(
    state.templates.map((template) =>
      template.id === id
        ? { ...template, text: trimmed }
        : template
    )
  );
  state.editingTemplateId = "";
  saveTemplates();
  renderTemplates();
  renderTaskSuggestions(elements.taskEntry.value);
}

function removeTemplate(id) {
  state.templates = state.templates.filter((template) => template.id !== id);
  state.editingTemplateId = "";
  saveTemplates();
  renderTemplates();
  renderTaskSuggestions(elements.taskEntry.value);
}

function renderTaskSuggestions(query) {
  elements.taskSuggestions.innerHTML = "";

  if (state.movingTaskIndex !== -1) {
    elements.taskSuggestions.classList.remove("visible");
    return;
  }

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
      acceptTaskSuggestion(template.text);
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

function getTypedTaskQuery() {
  const value = elements.taskEntry.value || "";
  const selectionStart = elements.taskEntry.selectionStart ?? value.length;
  return value.slice(0, selectionStart);
}

function getTopTemplateMatch(query) {
  return getTemplateMatches(query.toLowerCase())[0] || null;
}

function shouldInlineAutocompleteTaskEntry(event) {
  const entry = elements.taskEntry;
  return event?.inputType === "insertText"
    && !state.isTaskEntryComposing
    && !prefersTouchPrimaryInput()
    && entry.selectionStart === entry.value.length
    && entry.selectionEnd === entry.value.length;
}

function prefersTouchPrimaryInput() {
  return typeof window.matchMedia === "function"
    && window.matchMedia("(pointer: coarse)").matches;
}

function acceptTaskSuggestion(text) {
  elements.taskEntry.value = text;
  elements.taskEntry.setSelectionRange(text.length, text.length);
  elements.taskEntry.focus();
  renderTaskSuggestions(text);
}

function openHistoryDetail(date) {
  state.selectedHistoryDate = date;
  renderHistoryDetail();
  window.requestAnimationFrame(() => {
    elements.historyDetailClose.focus();
  });
}

function closeHistoryDetail() {
  state.selectedHistoryDate = "";
  renderHistoryDetail();
}

function openTaskDetail(text, trigger = null, index = -1) {
  taskDetailTrigger = trigger;
  state.selectedTaskDetail = { text, index, date: state.selectedDate, id: ensureDay(state.selectedDate).cells[index]?.id };
  renderTaskDetail();
  elements.taskDetailEditor.setCustomValidity("");
  elements.taskDetailEditor.focus();
}

function closeTaskDetail() {
  const index = state.selectedTaskDetail?.index;
  state.selectedTaskDetail = null;
  renderTaskDetail();
  if (taskDetailTrigger?.isConnected) {
    taskDetailTrigger.focus();
  } else if (Number.isInteger(index)) {
    elements.grid.querySelector(`[data-cell-index="${index}"] .task-copy`)?.focus();
  }
  taskDetailTrigger = null;
}

function saveTaskDetail(event) {
  event.preventDefault();
  const draft = state.selectedTaskDetail;
  if (!draft) return;
  if (syncCurrentDay()) return;
  const task = ensureDay(state.selectedDate).cells[draft.index];
  if (draft.date !== state.selectedDate || task?.id !== draft.id) {
    closeTaskDetail();
    return;
  }
  const text = elements.taskDetailEditor.value.trim();
  if (!text) {
    elements.taskDetailEditor.setCustomValidity("Enter a task before saving.");
    elements.taskDetailEditor.reportValidity();
    return;
  }
  state.selectedTaskDetail = null;
  taskDetailTrigger = null;
  if (task.text.trim() === text) {
    renderTaskDetail();
  } else {
    commitTaskText(draft.index, task.text, text);
  }
  elements.grid.querySelector(`[data-cell-index="${draft.index}"] .task-copy`)?.focus();
}

function closeDayPlanner() {
  state.dayPlannerDismissedForDate = state.selectedDate;
  renderDayPlanner(ensureDay(state.selectedDate));
}

function resolveCarryoverTask(taskId, action) {
  updateDay(state.selectedDate, (day) => {
    const prompt = day.carryoverPrompt;

    if (!prompt?.tasks?.length) {
      return;
    }

    const task = prompt.tasks.find((entry) => entry.id === taskId);

    if (!task) {
      return;
    }

    if (action === "move") {
      const openIndex = getOpenCellIndexes(day.cells)[0];

      if (openIndex !== undefined) {
        const cells = normalizeTasks(day.cells, getDayCellCount(day));
        cells[openIndex] = { id: crypto.randomUUID(), text: task.text, done: false };
        day.cells = cells;
        day.createdTotal += 1;
      }
    }

    if (action === "save") {
      const exists = state.templates.some((template) => template.text.toLowerCase() === task.text.toLowerCase());

      if (!exists) {
        state.templates = [{ id: crypto.randomUUID(), text: task.text }, ...state.templates];
        saveTemplates();
      }
    }

    day.carryoverPrompt.tasks = prompt.tasks.filter((entry) => entry.id !== taskId);

    if (!day.carryoverPrompt.tasks.length) {
      day.carryoverPrompt = null;
      day.carryoverHandled = true;
      state.dayPlannerDismissedForDate = "";
    }

    refreshDayMetrics(day);
  });

  render();
}

function updateDay(date, updater) {
  const snapshot = ensureDay(date);
  updater(snapshot);
  state.days[date] = normalizeDayData(snapshot);
  pruneDays();
  saveDays();
}

function ensureDay(date) {
  if (!state.days[date]) {
    state.days[date] = createDefaultDay(date);
    saveDays();
  }

  const day = normalizeDayData(state.days[date]);
  if (date === todayISO() && day.boardVersion < 2) {
    const pending = day.carryoverPrompt?.tasks || (
      day.createdTotal === 0 && day.cells.every((task) => !task.text.trim())
        ? buildPersistentCells(date).filter((task) => task.text.trim())
        : []
    );
    // Recover outstanding tasks from the old daily carryover prompt once.
    const existing = new Set(day.cells.filter((task) => task.text.trim()).map((task) => task.text.trim().toLowerCase()));
    pending.forEach((task) => {
      if (existing.has(task.text.trim().toLowerCase())) return;
      const index = day.cells.findIndex((cell) => !cell.text.trim());
      if (index === -1) return;
      day.cells[index] = { id: task.id || crypto.randomUUID(), text: task.text.trim(), done: false };
      existing.add(task.text.trim().toLowerCase());
    });
    day.boardVersion = 2;
    day.carryoverPrompt = null;
    day.carryoverHandled = true;
    refreshDayMetrics(day);
    state.days[date] = day;
    saveDays();
  }
  state.days[date] = day;
  return day;
}

function ensureHistoricalDay(date) {
  return state.days[date] ? normalizeDayData(state.days[date]) : null;
}

function createDefaultDay(date) {
  const previous = buildPersistentCells(date);
  const remaining = previous.filter((task) => task.text.trim());
  const size = remaining.length > state.preferredSize ** 2 ? 3 : state.preferredSize;
  const cells = previous.length === size ** 2
    ? previous
    : [...remaining, ...buildTasks(size ** 2)].slice(0, size ** 2);
  return normalizeDayData({
    boardVersion: 2,
    size,
    cells,
    createdTotal: 0,
    completedTotal: 0,
    linesClearedTotal: 0,
    scoreTotal: 0,
    won: false,
    everWon: false,
    clearedLineKeys: [],
    completedArchive: [],
    carryoverPrompt: null,
    carryoverHandled: true
  });
}

function buildPersistentCells(date) {
  const previousDate = Object.keys(state.days).filter((key) => key < date).sort().at(-1);
  const previousDay = state.days[previousDate];
  const cells = normalizeTasks(previousDay?.cells || previousDay?.tasks, getDayCellCount(previousDay))
    .map((task) => task.text.trim() && !task.done ? { ...task } : emptyTask());
  // An older installation may still have unfinished tasks in its carryover dialog.
  for (const task of normalizeCarryoverPrompt(previousDay?.carryoverPrompt)?.tasks || []) {
    if (cells.some((cell) => cell.text.trim().toLowerCase() === task.text.trim().toLowerCase())) continue;
    const index = cells.findIndex((cell) => !cell.text.trim());
    if (index === -1) break;
    cells[index] = { ...task, done: false };
  }
  return cells;
}

function normalizeDayData(day) {
  const normalizedCells = normalizeTasks(day?.cells || day?.tasks, getDayCellCount(day));
  const normalized = {
    boardVersion: Number(day?.boardVersion) || 1,
    size: getDaySize(day),
    cells: normalizedCells,
    createdTotal: Number.isFinite(Number(day?.createdTotal))
      ? Number(day.createdTotal)
      : normalizedCells.filter((task) => task.text.trim()).length,
    completedTotal: Number.isFinite(Number(day?.completedTotal))
      ? Number(day.completedTotal)
      : normalizedCells.filter((task) => task.text.trim() && task.done).length,
    linesClearedTotal: Number.isFinite(Number(day?.linesClearedTotal))
      ? Number(day.linesClearedTotal)
      : Number(day?.scoreTotal) || Number(day?.linesClearedTotal) || 0,
    won: Boolean(day?.won || (Number(day?.linesClearedTotal) || Number(day?.scoreTotal) || 0) > 0),
    everWon: Boolean(day?.everWon || day?.won || (Number(day?.linesClearedTotal) || Number(day?.scoreTotal) || 0) > 0),
    clearedLineKeys: Array.isArray(day?.clearedLineKeys) ? [...new Set(day.clearedLineKeys)] : [],
    completedArchive: normalizeCompletedArchive(day?.completedArchive),
    carryoverPrompt: normalizeCarryoverPrompt(day?.carryoverPrompt),
    carryoverHandled: Boolean(day?.carryoverHandled)
  };

  refreshDayMetrics(normalized);
  return normalized;
}

function normalizeCarryoverPrompt(prompt) {
  if (!prompt || !Array.isArray(prompt.tasks) || !prompt.tasks.length) {
    return null;
  }

  return {
    sourceDate: prompt.sourceDate || "",
    tasks: prompt.tasks
      .filter((task) => typeof task?.text === "string" && task.text.trim())
      .map((task) => ({
        id: task.id || crypto.randomUUID(),
        text: task.text.trim()
      }))
  };
}

function refreshDayMetrics(day) {
  const cells = normalizeTasks(day.cells, getDayCellCount(day));
  const clearedLineKeys = getCompletedLineKeys(cells);
  day.cells = cells;
  day.completedTotal = cells.filter((task) => task.text.trim() && task.done).length;
  day.linesClearedTotal = clearedLineKeys.length;
  day.scoreTotal = day.linesClearedTotal;
  day.won = day.linesClearedTotal > 0;
  day.clearedLineKeys = clearedLineKeys;
}

function normalizeTasks(tasks, requiredLength) {
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  return Array.from({ length: requiredLength }, (_, index) => ({
    id: safeTasks[index]?.id || "",
    text: safeTasks[index]?.text || "",
    done: Boolean(safeTasks[index]?.done)
  }));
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

function buildTasks(count) {
  return Array.from({ length: count }, () => emptyTask());
}

function emptyTask() {
  return { id: "", text: "", done: false };
}

function formatCountLabel(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function countOpenSlots(day) {
  return getOpenCellIndexes(day.cells).length;
}

function getOpenCellIndexes(cells) {
  return normalizeTasks(cells, cells?.length === 4 ? 4 : GRID_CELLS)
    .map((task, index) => (!task.text.trim() ? index : -1))
    .filter((index) => index >= 0);
}

function getTasksDoneCount(day) {
  if (!day) {
    return 0;
  }

  return normalizeTasks(day.cells, getDayCellCount(day)).filter((task) => task.text.trim() && task.done).length;
}

function getLinesClearedCount(day) {
  if (!day) {
    return 0;
  }

  return Number(day.linesClearedTotal) || 0;
}

function getClosedTasksForDay(day) {
  if (!day) {
    return [];
  }

  return normalizeTasks(day.cells, getDayCellCount(day))
    .filter((task) => task.text.trim() && task.done)
    .map((task) => ({
      id: task.id || crypto.randomUUID(),
      text: task.text.trim()
    }));
}

function resolveSelectedStatsDate(points) {
  const dates = new Set(points.map((point) => point.date));

  if (state.selectedStatsDate && dates.has(state.selectedStatsDate)) {
    return state.selectedStatsDate;
  }

  const newestActive = [...points].reverse().find((point) => point.tasksDone > 0 || point.linesCleared > 0);
  state.selectedStatsDate = newestActive?.date || todayISO();
  return state.selectedStatsDate;
}

function getCompletedLineKeys(cells) {
  return buildLineDefinitions(cells.length === 4 ? 2 : 3)
    .filter((line) => line.indexes.every((index) => cells[index].text.trim() && cells[index].done))
    .map((line) => line.key);
}

function flattenLineIndexes(lineKeys, size = GRID_SIZE) {
  return [...new Set(
    buildLineDefinitions(size)
      .filter((line) => lineKeys.includes(line.key))
      .flatMap((line) => line.indexes)
  )];
}

function getRecommendedTask(day) {
  if (!day) {
    return null;
  }

  const cells = normalizeTasks(day.cells, getDayCellCount(day));
  const candidates = new Map();

  buildLineDefinitions(getDaySize(day)).forEach((line) => {
    const tasks = line.indexes.map((index) => ({ index, task: cells[index] }));
    const completed = tasks.filter((entry) => entry.task.text.trim() && entry.task.done);
    const active = tasks.filter((entry) => entry.task.text.trim() && !entry.task.done);
    const empty = tasks.filter((entry) => !entry.task.text.trim());

    if (completed.length === getDaySize(day) - 1 && active.length === 1 && empty.length === 0) {
      const candidate = active[0];
      const current = candidates.get(candidate.index) || { weight: 0, text: candidate.task.text };
      candidates.set(candidate.index, { weight: current.weight + 1, text: candidate.task.text });
    }
  });

  if (!candidates.size) {
    return null;
  }

  const [index, info] = [...candidates.entries()].sort((a, b) => b[1].weight - a[1].weight)[0];
  return { index, text: info.text, weight: info.weight };
}

function getProgressCopy(tasksDone, linesCleared, recommendation, capacity = GRID_CELLS) {
  return {
    meta: `${tasksDone} of ${capacity} tasks completed`,
    summary: `${formatCountLabel(linesCleared, "line", "lines")} today`,
    detail: recommendation ? "One more task completes a line." : "Complete a row, column, or diagonal."
  };
}

function triggerLineClearFeedback(indexes, gainedCount, wonNow) {
  state.lineClearPulse = indexes;

  if (state.lineClearTimer) {
    window.clearTimeout(state.lineClearTimer);
  }

  state.lineClearTimer = window.setTimeout(() => {
    state.lineClearPulse = [];
    state.lineClearTimer = 0;
    render();
  }, prefersReducedMotion() ? 160 : 850);

  const day = ensureDay(state.selectedDate);
  const collected = getLinesClearedCount(day);
  const total = buildLineDefinitions(day.size).length;
  const title = collected === total ? "Every line collected!" : wonNow ? "Your first line!" : `+${formatCountLabel(gainedCount, "line", "lines")}. Nicely done.`;
  const detail = `${collected} of ${total} lines collected today`;

  showToast(title, detail);
}

function triggerNewTaskFeedback(index) {
  state.newTaskPulse = [index];

  if (state.newTaskTimer) {
    window.clearTimeout(state.newTaskTimer);
  }

  state.newTaskTimer = window.setTimeout(() => {
    state.newTaskPulse = [];
    state.newTaskTimer = 0;
    render();
  }, prefersReducedMotion() ? 120 : 260);
}

function showToast(title, detail = "", options = {}) {
  const { actionLabel = "", onAction = null, duration = prefersReducedMotion() ? 900 : 1800 } = options;

  state.toast = { title, detail, actionLabel, onAction };

  if (state.toastTimer) {
    window.clearTimeout(state.toastTimer);
  }

  state.toastTimer = window.setTimeout(() => {
    state.toast = null;
    state.toastTimer = 0;
    renderToast();
  }, duration);

  renderToast();
}

function getHistoryIntensity(day) {
  const lines = getLinesClearedCount(day);
  const tasksDone = getTasksDoneCount(day);

  if (lines >= 3 || tasksDone >= 6) {
    return 4;
  }

  if (lines >= 2 || tasksDone >= 4) {
    return 3;
  }

  if (lines >= 1 || tasksDone >= 2) {
    return 2;
  }

  if (tasksDone > 0) {
    return 1;
  }

  return 0;
}

function countDaysWon() {
  return Object.values(state.days).filter((day) => getLinesClearedCount(day) > 0).length;
}

function countTotalLinesCleared() {
  return Object.values(state.days).reduce((sum, day) => sum + getLinesClearedCount(day), 0);
}

function countTotalTasksDone() {
  return Object.values(state.days).reduce((sum, day) => sum + getTasksDoneCount(day), 0);
}

function queueTaskEntryFocus() {
  state.shouldFocusTaskEntry = true;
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

function pruneDays() {
  state.days = pruneStoredDays(state.days);
}

function pruneStoredDays(days) {
  const entries = Object.entries(days);
  const latestDate = Object.keys(days).sort().at(-1);
  const cutoff = new Date(`${todayISO()}T12:00:00`);
  cutoff.setDate(cutoff.getDate() - (HISTORY_RETENTION_DAYS - 1));

  return Object.fromEntries(
    entries
      .filter(([date]) => date === latestDate || new Date(`${date}T12:00:00`) >= cutoff)
      .map(([date, day]) => [date, normalizeDayData(day)])
  );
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

function shuffleList(items) {
  const shuffled = [...items];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled;
}

function formatCellLabel(index, size = GRID_SIZE) {
  const row = Math.floor(index / size) + 1;
  const column = ["A", "B", "C"][index % size];
  return `${column}${row}`;
}

function buildLineDefinitions(size) {
  const lines = [];

  for (let row = 0; row < size; row += 1) {
    lines.push({
      key: `row-${row}`,
      indexes: Array.from({ length: size }, (_, column) => row * size + column)
    });
  }

  for (let column = 0; column < size; column += 1) {
    lines.push({
      key: `col-${column}`,
      indexes: Array.from({ length: size }, (_, row) => row * size + column)
    });
  }

  lines.push({
    key: "diag-main",
    indexes: Array.from({ length: size }, (_, index) => index * (size + 1))
  });

  lines.push({
    key: "diag-anti",
    indexes: Array.from({ length: size }, (_, index) => (index + 1) * (size - 1))
  });

  return lines;
}

function prefersReducedMotion() {
  return typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function todayISO() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function shiftISODate(date, days) {
  const shifted = new Date(`${date}T12:00:00`);
  shifted.setDate(shifted.getDate() + days);
  return shifted.toISOString().slice(0, 10);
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

function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || location.protocol === "file:") {
    return;
  }

  const register = () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  };

  if (document.readyState === "complete") {
    register();
    return;
  }

  window.addEventListener("load", register, { once: true });
}


function setupInstall() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    elements.installButton.hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    elements.installButton.hidden = true;
  });
  elements.installButton.addEventListener("click", async () => {
    const prompt = installPrompt;
    if (!prompt) return;
    installPrompt = null;
    elements.installButton.hidden = true;
    await prompt.prompt();
  });
}
