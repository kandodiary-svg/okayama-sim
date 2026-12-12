// Run with node tools/tests/jr_walk_regression.js.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

const source = readFileSync(join(__dirname, "../app/app.js"), "utf8");

function loadFunctions(first, last, names, bindings) {
  const start = source.indexOf("  function " + first + "(");
  const end = source.indexOf(last.startsWith("  ") ? last : "  function " + last + "(", start);
  assert(start >= 0 && end > start);
  return vm.runInNewContext(source.slice(start, end) + "\n" + names, bindings);
}

const door = { side: 1, z: -5.6, w: 1.3 };
const car = { kind: "jr", doors: [door], blocks: [], hw: 1.45, wx: 1.36, zMin: -10.6, zMax: 9.01 };
const W = { car, lx: 1.281, lz: door.z };
let open = 0;
const step = loadFunctions("inDoor", "enterCar", "stepInside", {
  R_IN: 0.18,
  W,
  doorOpen: () => open,
});

assert.equal(step(car, 1.23, door.z), "ok", "a rider can retreat from a closed doorway");
assert.equal(step(car, 1.30, door.z), false, "the closed door still blocks movement toward the platform");
assert.equal(step(car, W.lx, door.z + 0.05), false, "the closed door does not allow lateral movement");
assert.equal(step(car, 1.23, door.z + 0.7), false, "the carriage wall remains solid");
open = 1;
assert.equal(step(car, 1.58, door.z), "exit", "an open door still allows leaving the carriage");
car.kind = "tram";
open = 0;
assert.equal(step(car, 1.23, door.z), false, "the retreat applies to JR only");

const JW = { act: new Map(), done: new Set() };
const departure = loadFunctions("jwDeparture", "sideToward", "jwDeparture", { JW });
const key = "55@86400";
const stop = 2;
const ta = [250, 420, 700, 850];
const td = [270, 450, 730, 880];
const active = { index: 2, dwell: 10, jw: { tl: { ta, td, okI: 2 } } };
function assertDeparture(result, time, here) {
  assert.equal(result?.t, time);
  assert.equal(result?.here, here);
}

assertDeparture(departure(key, stop, 730, 700), 730, false);
assert.equal(departure(key, stop, 730, 731), null);
JW.act.set(key, active);
assertDeparture(departure(key, stop, 730, 740), 750, true);
assertDeparture(departure(key, 3, 880, 740), 900, false);
active.dwell = 0;
assertDeparture(departure(key, stop, 730, 740), 770, false);
active.index = 3;
assert.equal(departure(key, stop, 730, 740), null);
JW.done.add(key);
active.index = 2;
active.dwell = 10;
assertDeparture(departure(key, undefined, 730, 740), 750, true);
JW.act.delete(key);
assert.equal(departure(key, 3, 880, 740), null);
assertDeparture(departure("55@172800", stop, 173530, 172000), 173530, false);
const run = { id: 55, depT: 730 };
const row = ["普通", "総社", "00:12", "10", "2", run];
row.t = 86400 + run.depT;
const okayamaDeps = loadFunctions("jwOkayamaDeps", "jwDepsAt", "jwOkayamaDeps", {
  DAY: 86400,
  JW,
  JRT: { runs: [run], next: () => [row] },
  jwDeparture: departure,
  jwTimeline: (_run, day) => ({ okI: 0, td: [day + run.depT + 40] }),
});
JW.done.clear();
JW.delay = { [key]: 40 };
const now = row.t + 5;
assert.equal(okayamaDeps(new Set(), now, 3600)[0]?.t, row.t + 40);
assert.equal(okayamaDeps(new Set(), now, 10).length, 0);
const outgoingDeck = { br: "kb", side: -1, jx: true, y: 17, st: "総社" };
const otherBranch = { br: "hb", side: 1, y: 17 };
const homeBranch = { br: "kb", side: 1, y: 17 };
const deckByX = new Map([[10, otherBranch], [15, homeBranch]]);
const point = (x) => ({ x, y: 17, z: 0 });
JW.spots = [
  { name: "総社", ext: "hb", ln: "sanyo_e", entry: point(10) },
  { name: "総社", ext: "kb", ln: "kibi", entry: point(15) },
];
const transfer = loadFunctions("stationAccess", "  gate.addEventListener", "stationAccess", {
  W: point(0), JW, JX: { platformAt: (x) => deckByX.get(x) },
  WCol: { depth: () => 0 }, R_BODY: 0.23,
  platformAt: () => outgoingDeck, isHS: () => false,
  near: (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  usable: () => true,
});
assert.equal(transfer()?.spot.x, 15, "the opposite platform of the same line takes precedence");
deckByX.delete(15);
assert.equal(transfer()?.spot.x, 10, "another platform remains available when no same-line platform matches");
console.log("JR doorway, timetable, and platform transfer regression checks passed");
