/* Runs the Apps Script file against a stand-in for Drive, to check apply, undo, reset and refusals. */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function load() {
  let now = 1e12;
  const drive = {}, store = {};
  let n = 0, broken = false;
  const file = id => ({
    getId: () => id,
    getSharingAccess: () => drive[id].access,
    setSharing: (a) => { if (!broken) drive[id].access = a; },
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
  return { box, drive, post, get: () => box.doGet(), later: m => { now += m * 60000; }, breakDrive: () => { broken = true; } };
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
  assert.equal(r.log.length, 1);
  assert.ok(s.post({ action: "undo" }).files.every(f => f.public));
});
test("unknown ids, odd input and unknown actions are refused with nothing changed", () => {
  const s = load(), good = s.get().files[0].id;
  for (const b of [{ action: "apply", ids: [good, "nope"] }, { action: "apply", ids: ["__proto__"] }, { action: "apply" }, { action: "delete" }]) {
    assert.equal(s.post(b).ok, false);
  }
  assert.ok(s.get().files.every(f => f.public));
});
test("forgotten changes are undone after 15 minutes", () => {
  const s = load(), a = s.get().files[0].id;
  s.post({ action: "apply", ids: [a] });
  s.later(14);
  assert.equal(s.get().files[0].public, false);
  s.later(2);
  assert.ok(s.get().files[0].public);
});
test("a change Drive ignores is reported as an error", () => {
  const s = load(), a = s.get().files[0].id;
  s.breakDrive();
  assert.equal(s.post({ action: "apply", ids: [a] }).ok, false);
});
