import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import vm from "node:vm";

const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");

function app(savedDays = {}) {
  let clock = "2026-12-07T12:00:00";
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [clock])); }
    static now() { return new Date(clock).getTime(); }
  }
  const values = new Map([["day-grid-v1", JSON.stringify(savedDays)]]);
  const node = () => ({
    value: "", disabled: false, hidden: false, innerHTML: "", textContent: "",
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
  vm.runInContext("render = () => {}; showToast = () => {}; triggerNewTaskFeedback = () => {};", context);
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
