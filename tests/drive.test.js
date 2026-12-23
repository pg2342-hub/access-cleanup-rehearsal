/* Runs the Apps Script file against a stand-in for Drive, to check apply, undo, reset and refusals. */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function load() {
  let now = 1e12;
  const drive = {}, store = {};
  let n = 0, broken = null;
  const file = id => ({
    getId: () => id,
    getSharingAccess: () => drive[id].access,
    setContent: () => {},
    setSharing: (a, p) => {
      if (p === "NONE" && a !== "ANYONE_ANY") throw new Error("Drive refuses NONE here");
      if (broken === "error") throw new Error("Drive error");
      if (broken !== id && broken !== "ignore") drive[id].access = a;
    },
  });
  const folder = { createFile: (name) => { const id = "d" + ++n; drive[id] = { name, access: "PRIVATE" }; return file(id); } };
  let made = false;
  const box = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => store[k] ?? null, setProperty: (k, v) => { store[k] = v; } }) },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: "ANYONE", PRIVATE: "PRIVATE" }, Permission: { VIEW: "VIEW", NONE: "NONE" },
      getFoldersByName: () => ({ hasNext: () => made, next: () => folder }), createFolder: () => { made = true; return folder; },
      getFileById: id => file(id),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: t => ({ setMimeType: () => JSON.parse(t) }) },
    MimeType: { PLAIN_TEXT: "text" }, Logger: { log() {} }, Date: { now: () => now }, JSON, Object, Array, Set, String, Error,
  };
  const src = fs.readFileSync(path.join(__dirname, "../drive/Code.gs"), "utf8");
  vm.createContext(box);
  vm.runInContext(src, box);
  box.setup();
  const post = b => box.doPost({ postData: { contents: JSON.stringify(b) } });
  return { box, drive, post, get: () => box.doGet(), later: m => { now += m * 60000; }, breakDrive: how => { broken = how; } };
}

test("setup makes every sample public, and twice makes no copies", () => {
  const s = load(), n = Object.keys(s.drive).length;
  s.box.setup();
  assert.equal(Object.keys(s.drive).length, n);
  assert.ok(s.get().files.every(f => f.public));
});
test("apply closes only the named files and undo opens them again", () => {
  const s = load(), [a, b] = s.get().files;
  const r = s.post({ action: "apply", ids: [a.id] });
  assert.equal(r.files.find(f => f.id === a.id).public, false);
  assert.equal(r.files.find(f => f.id === b.id).public, true);
  s.later(1);
  assert.ok(s.post({ action: "undo" }).files.every(f => f.public));
});
test("files that are not ready, odd input and unknown actions are refused with nothing changed", () => {
  const s = load(), files = s.get().files, good = files[0].id, held = files[files.length - 1].id;
  for (const b of [{ action: "apply", ids: [good, "nope"] }, { action: "apply", ids: [held] }, { action: "apply", ids: ["__proto__"] },
    { action: "apply" }, { action: "delete" }]) assert.equal(s.post(b).ok, false);
  assert.ok(s.get().files.every(f => f.public));
});
test("a second change within five seconds is turned away", () => {
  const s = load(), a = s.get().files[0].id;
  s.post({ action: "apply", ids: [a] });
  assert.equal(s.post({ action: "undo" }).ok, false);
  assert.equal(s.get().files[0].public, false);
});
test("forgotten changes are undone after 15 minutes", () => {
  const s = load(), a = s.get().files[0].id;
  s.post({ action: "apply", ids: [a] });
  s.later(14);
  assert.equal(s.get().files[0].public, false);
  s.later(2);
  assert.ok(s.get().files[0].public);
});
test("a change Drive ignores is reported, and the other files still close", () => {
  const s = load(), [a, b] = s.get().files.map(f => f.id);
  s.breakDrive("d1");
  const r = s.post({ action: "apply", ids: [a, b] });
  assert.deepEqual(r.failed, [a]);
  assert.equal(r.files[1].public, false);
});
test("one failing file does not block undo or the page", () => {
  const s = load(), [a, b] = s.get().files.map(f => f.id);
  s.post({ action: "apply", ids: [a, b] });
  delete s.drive.d1;
  s.later(1);
  const r = s.post({ action: "undo" });
  assert.ok(r.ok);
  assert.equal(r.files[0].public, null);
  assert.equal(r.files[1].public, true);
});
