import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import vm from "node:vm";

const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");

function app(savedDays = {}, preferredSize = 3) {
  let clock = "2026-12-07T12:00:00";
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [clock])); }
    static now() { return new Date(clock).getTime(); }
  }
  const values = new Map([["day-grid-v1", JSON.stringify(savedDays)], ["day-grid-size-v1", String(preferredSize)]]);
  const node = () => ({
    value: "", disabled: false, hidden: false, innerHTML: "", textContent: "",
    selectionStart: 0, selectionEnd: 0,
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; },
    querySelector: node, querySelectorAll: () => [], focus() {},
    classList: { add() {}, remove() {}, toggle() {} },
    setCustomValidity() {}, reportValidity() {}, setAttribute() {}
  });
  const context = vm.createContext({
    Date: Clock, Intl, console, crypto: { randomUUID },
    localStorage: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) },
    document: { querySelector: node, querySelectorAll: () => [] },
    window: { setTimeout: () => 1, clearTimeout() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}, matchMedia: () => ({ matches: true }) }
  });
  vm.runInContext(source.replace("\ninit();\n", "\n"), context);
  vm.runInContext("render = () => {}; showToast = () => {}; triggerNewTaskFeedback = () => {}; renderTaskSuggestions = () => {};", context);
  return {
    run: (expression) => vm.runInContext(expression, context),
    read: (expression) => JSON.parse(JSON.stringify(vm.runInContext(expression, context))),
    nextDay: () => { clock = "2026-12-08T12:00:00"; }
  };
}

const task = (text, done = false) => ({ id: text, text, done });
const board = (cells) => ({ boardVersion: 2, cells, createdTotal: cells.length });

test("unfinished tasks persist in the same positions across a gap in visits", () => {
  const subject = app({ "2026-12-03": board([task("Read"), task("Run", true), task("Call")]) });
  const today = subject.read('ensureDay("2026-12-07")');
  assert.equal(today.cells[0].text, "Read");
  assert.equal(today.cells[1].text, "");
  assert.equal(today.cells[2].text, "Call");
  assert.equal(today.carryoverPrompt, null);
  assert.equal(today.completedTotal, 0);
  assert.equal(today.linesClearedTotal, 0);
  assert.equal(subject.read('state.days["2026-12-03"].cells[1].done'), true);
});

test("the last board survives history pruning after a long absence", () => {
  const subject = app({ "2026-08-01": board([task("Finish the book")]) });
  assert.equal(subject.read('ensureDay("2026-12-07").cells[0].text'), "Finish the book");
});

test("nine completed tasks keep their spaces and produce all eight lines", () => {
  const subject = app();
  subject.run('for (let i = 0; i < 9; i++) addTaskToRandomCell(`Task ${i}`);');
  subject.run('for (let i = 0; i < 9; i++) toggleTaskDone(i, true);');
  subject.run('deleteTask(0); addTaskToRandomCell("Tenth task");');
  const today = subject.read('ensureDay("2026-12-07")');
  assert.equal(today.completedTotal, 9);
  assert.equal(today.linesClearedTotal, 8);
  assert.equal(today.createdTotal, 9);
  assert.equal(today.cells.filter((item) => item.text).length, 9);
  assert.equal(subject.read('countOpenSlots(ensureDay("2026-12-07"))'), 0);
  subject.nextDay();
  assert.equal(subject.read('countOpenSlots(ensureDay("2026-12-08"))'), 9);
  assert.equal(subject.read('state.days["2026-12-07"].linesClearedTotal'), 8);
});

test("completing a task does not free a slot until tomorrow", () => {
  const subject = app();
  subject.run('state.days["2026-12-07"] = normalizeDayData({ boardVersion: 2, cells: [ { id: "a", text: "Read", done: false } ] });');
  subject.run('toggleTaskDone(0, true); deleteTask(0);');
  assert.equal(subject.read('ensureDay("2026-12-07").cells[0].text'), "Read");
  assert.equal(subject.read('countOpenSlots(ensureDay("2026-12-07"))'), 8);
  subject.run('commitTaskText(0, "Read", "");');
  assert.equal(subject.read('ensureDay("2026-12-07").cells[0].text'), "Read");
});

test("editing text preserves the task identity, position, and completion status", () => {
  const subject = app();
  subject.run('state.days["2026-12-07"] = normalizeDayData({ boardVersion: 2, cells: [{ id: "a", text: "Read", done: true }] });');
  subject.run('commitTaskText(0, "Read", "Read chapter two");');
  const edited = subject.read('ensureDay("2026-12-07").cells[0]');
  assert.deepEqual(edited, { id: "a", text: "Read chapter two", done: true });
});

test("undoing a completion removes its lines without duplicating the daily score", () => {
  const subject = app({ "2026-12-07": board([task("A", true), task("B", true), task("C", true)]) });
  assert.equal(subject.read('ensureDay("2026-12-07").linesClearedTotal'), 1);
  subject.run('toggleTaskDone(2, false);');
  assert.equal(subject.read('ensureDay("2026-12-07").linesClearedTotal'), 0);
  subject.run('toggleTaskDone(2, true);');
  assert.equal(subject.read('ensureDay("2026-12-07").linesClearedTotal'), 1);
});

test("the old carryover dialog migrates into the board without removing today's tasks", () => {
  const subject = app({ "2026-12-07": {
    cells: [task("New task")], createdTotal: 1,
    carryoverPrompt: { sourceDate: "2026-12-06", tasks: [task("Unfinished task")] }
  } });
  const today = subject.read('ensureDay("2026-12-07")');
  assert.equal(today.cells[0].text, "New task");
  assert.equal(today.cells[1].text, "Unfinished task");
  assert.equal(today.carryoverPrompt, null);
  assert.equal(today.boardVersion, 2);
  subject.run('ensureDay("2026-12-07");');
  assert.equal(subject.read('ensureDay("2026-12-07").cells.filter(item => item.text).length'), 2);
});

test("the open app switches days and carries its unfinished tasks forward", () => {
  const subject = app({ "2026-12-07": board([task("Keep going"), task("Finished", true)]) });
  subject.run('state.movingTaskIndex = 0; state.selectedTaskDetail = { text: "draft" };');
  subject.nextDay();
  assert.equal(subject.run('syncCurrentDay()'), true);
  assert.equal(subject.read('state.selectedDate'), "2026-12-08");
  assert.equal(subject.read('state.movingTaskIndex'), -1);
  assert.equal(subject.read('state.selectedTaskDetail'), null);
  assert.equal(subject.read('ensureDay(state.selectedDate).cells[0].text'), "Keep going");
  assert.equal(subject.read('ensureDay(state.selectedDate).cells[1].text'), "");
});

test("a pending carryover from an older visit is recovered on the next visit", () => {
  const subject = app({ "2026-12-01": {
    cells: [task("Current task")],
    carryoverPrompt: { sourceDate: "2026-11-30", tasks: [task("Still pending")] }
  } });
  const today = subject.read('ensureDay("2026-12-07")');
  assert.deepEqual(today.cells.filter((item) => item.text).map((item) => item.text), ["Current task", "Still pending"]);
  assert.equal(today.carryoverPrompt, null);
});

function desktopEntry(value, caret = value.length) {
  const subject = app();
  subject.run(`
    window.matchMedia = () => ({ matches: false });
    state.templates = [{ id: "read", text: "Read 10 pages" }];
    elements.taskEntry.value = ${JSON.stringify(value)};
    elements.taskEntry.setSelectionRange(${caret}, ${caret});
  `);
  return subject;
}

for (const inputType of ["deleteContentBackward", "deleteContentForward"]) {
  test(`${inputType} keeps the edited library text instead of restoring it`, () => {
    const subject = desktopEntry("Read 10 page");
    subject.run(`handleTaskEntryInput({ inputType: "${inputType}" });`);
    assert.equal(subject.read("elements.taskEntry.value"), "Read 10 page");
    assert.equal(subject.read("elements.taskEntry.selectionStart"), 12);
  });
}

test("editing inside a matching task preserves the rest of the user's text", () => {
  const subject = desktopEntry("Read pages", 5);
  subject.run('handleTaskEntryInput({ inputType: "insertText" });');
  assert.equal(subject.read("elements.taskEntry.value"), "Read pages");
  assert.equal(subject.read("elements.taskEntry.selectionStart"), 5);
});

test("pasting a library prefix does not replace the pasted text", () => {
  const subject = desktopEntry("Read 10");
  subject.run('handleTaskEntryInput({ inputType: "insertFromPaste" });');
  assert.equal(subject.read("elements.taskEntry.value"), "Read 10");
});

test("typing at the end still offers inline completion with the correct selection", () => {
  const subject = desktopEntry("Read ");
  subject.run('handleTaskEntryInput({ inputType: "insertText" });');
  assert.equal(subject.read("elements.taskEntry.value"), "Read 10 pages");
  assert.equal(subject.read("elements.taskEntry.selectionStart"), 5);
  assert.equal(subject.read("elements.taskEntry.selectionEnd"), 13);
});

test("deleting a task removes it immediately without a recovery prompt", () => {
  const subject = app({ "2026-12-07": board([task("Read 10 pages")]) });
  subject.run('state.toast = { title: "Added to square" }; state.toastTimer = 1; deleteTask(0);');
  assert.equal(subject.read('ensureDay("2026-12-07").cells[0].text'), "");
  assert.equal(subject.read('loadDays()["2026-12-07"].cells[0].text'), "");
  assert.equal(subject.read("state.toast"), null);
  assert.equal(subject.read("state.toastTimer"), 0);
});

test("an empty square can switch to four cells and remember the choice", () => {
  const subject = app();
  assert.equal(subject.run("resizeSquare(2)"), true);
  assert.equal(subject.read('ensureDay("2026-12-07").cells.length'), 4);
  assert.equal(subject.read("loadBoardSize()"), 2);
  assert.equal(subject.read('ensureDay("2026-12-08").size'), 2);
});

test("four tasks fill the small square, create six lines, and open four spaces tomorrow", () => {
  const subject = app({}, 2);
  subject.run('for (let i = 0; i < 4; i++) addTaskToRandomCell(`Small task ${i}`);');
  subject.run('for (let i = 0; i < 4; i++) toggleTaskDone(i, true);');
  subject.run('addTaskToRandomCell("Fifth task"); deleteTask(0);');
  const today = subject.read('ensureDay("2026-12-07")');
  assert.equal(today.cells.length, 4);
  assert.equal(today.completedTotal, 4);
  assert.equal(today.linesClearedTotal, 6);
  assert.equal(subject.read('countOpenSlots(ensureDay("2026-12-07"))'), 0);
  subject.nextDay();
  assert.equal(subject.read('countOpenSlots(ensureDay("2026-12-08"))'), 4);
  assert.equal(subject.read('ensureDay("2026-12-08").linesClearedTotal'), 0);
});

test("changing size cannot discard tasks from a populated square", () => {
  const subject = app({ "2026-12-07": board([task("Keep this task")]) });
  assert.equal(subject.run("resizeSquare(2)"), false);
  const today = subject.read('ensureDay("2026-12-07")');
  assert.equal(today.size, 3);
  assert.equal(today.cells[0].text, "Keep this task");
});

test("four-cell carryover and nine-cell history keep their own line definitions", () => {
  const subject = app({
    "2026-12-05": board(Array.from({ length: 9 }, (_, i) => task(`Old ${i}`, true))),
    "2026-12-06": { ...board([task("Read"), task("Run", true)]), size: 2 }
  }, 2);
  const today = subject.read('ensureDay("2026-12-07")');
  assert.equal(today.cells.length, 4);
  assert.equal(today.cells[0].text, "Read");
  assert.equal(today.cells[1].text, "");
  assert.equal(subject.read('ensureHistoricalDay("2026-12-05").linesClearedTotal'), 8);
});

test("deleting a library entry is saved immediately and leaves placed tasks intact", () => {
  const subject = app({ "2026-12-07": board([task("Read 10 pages")]) });
  subject.run('renderTemplates = () => {}; state.templates = [{ id: "read", text: "Read 10 pages" }]; removeTemplate("read");');
  assert.deepEqual(subject.read("loadTemplates()"), []);
  assert.equal(subject.read('ensureDay("2026-12-07").cells[0].text'), "Read 10 pages");
  assert.equal(subject.read("state.toast"), null);
});


test("line guidance never promises a line through an empty space", () => {
  const subject = app({ "2026-12-07": board([task("Read", true), task("Run", true)]) });
  const progress = subject.read('getLineProgress(ensureDay("2026-12-07"))');
  assert.equal(progress.next, null);
  assert.equal(progress.recommendation, null);
  assert.equal(progress.collected, 0);
  assert.equal(progress.lines.length, 8);
});

test("the next-line hint chooses the task that completes the most lines", () => {
  const subject = app({ "2026-12-07": board(Array.from({ length: 9 }, (_, i) => task(`Task ${i}`, i !== 4))) });
  const progress = subject.read('getLineProgress(ensureDay("2026-12-07"))');
  assert.equal(progress.collected, 4);
  assert.equal(progress.recommendation.index, 4);
  assert.equal(progress.recommendation.weight, 4);
  assert.equal(progress.next.remaining, 1);
  assert.ok(progress.next.indexes.includes(4));
  subject.run('toggleTaskDone(4, true);');
  assert.equal(subject.read('getLineProgress(ensureDay("2026-12-07")).collected'), 8);
  assert.equal(subject.read('getLineProgress(ensureDay("2026-12-07")).next'), null);
});

test("the closest available line is selected before a distant one", () => {
  const subject = app({ "2026-12-07": board(Array.from({ length: 9 }, (_, i) => task(`Task ${i}`, i === 6))) });
  const progress = subject.read('getLineProgress(ensureDay("2026-12-07"))');
  assert.equal(progress.next.remaining, 2);
  assert.ok(progress.next.indexes.includes(6));
});

test("the small square's six-line collection updates when completion is undone", () => {
  const subject = app({ "2026-12-07": { ...board(Array.from({ length: 4 }, (_, i) => task(`Small ${i}`, true))), size: 2 } }, 2);
  const progress = subject.read('getLineProgress(ensureDay("2026-12-07"))');
  assert.equal(progress.lines.length, 6);
  assert.equal(progress.collected, 6);
  assert.equal(progress.next, null);
  subject.run('toggleTaskDone(0, false);');
  assert.equal(subject.read('getLineProgress(ensureDay("2026-12-07")).collected'), 3);
  assert.equal(subject.read('getLineProgress(ensureDay("2026-12-07")).recommendation.weight'), 3);
});


test("new users launch into Home while existing tasks and library users go straight to Square", () => {
  const fresh = app();
  assert.equal(fresh.read("getLaunchView(state.days, state.templates)"), "home");
  const returning = app({ "2026-12-06": board([task("Keep my task")]) });
  assert.equal(returning.read("getLaunchView(state.days, state.templates)"), "tasks");
  assert.equal(fresh.read('getLaunchView({}, [{ id: "a", text: "Read" }])'), "tasks");
});

test("starting an empty square remembers the chosen size and skips Home on the next launch", () => {
  const subject = app();
  subject.run('state.currentView = "home"; resizeSquare(2); startSquare();');
  assert.equal(subject.read("state.currentView"), "tasks");
  assert.equal(subject.read("loadBoardSize()"), 2);
  assert.equal(subject.read("getLaunchView(state.days, state.templates)"), "tasks");
  assert.equal(subject.read('ensureDay("2026-12-07").cells.length'), 4);
});

test("Home and app sections have direct links that preserve saved tasks", () => {
  const subject = app({ "2026-12-07": board([task("Keep my task")]) });
  for (const [hash, view] of [["#home", "home"], ["#square", "tasks"], ["#stats", "stats"], ["#library", "templates"]]) {
    assert.equal(subject.read(`getLaunchView(state.days, state.templates, ${JSON.stringify(hash)})`), view);
  }
  subject.run('navigateToView("home"); startSquare();');
  assert.equal(subject.read('ensureDay("2026-12-07").cells[0].text'), "Keep my task");
});

test("the welcome example shows a line without inserting demo tasks into the real square", () => {
  for (const size of [2, 3]) {
    const subject = app({}, size);
    const preview = subject.read('getHomePreview(ensureDay("2026-12-07"))');
    assert.equal(preview.isExample, true);
    assert.equal(preview.tasks.filter((item) => item.done).length, size);
    assert.equal(subject.read('ensureDay("2026-12-07").cells.filter((item) => item.text).length'), 0);
    assert.equal(subject.read('getLinesClearedCount(ensureDay("2026-12-07"))'), 0);
  }
});
