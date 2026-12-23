const test = require("node:test");
const assert = require("node:assert");
const E = require("../docs/engine.js");
const raw = require("../data/company.json");
const co = E.withLabels(raw);

const small = (grants, opens) => E.withLabels({
  personal: "p.example", people: { a: { dept: "X" }, b: { dept: "X" }, c: { dept: "Y" } },
  files: [{ id: "f", truth: { patient: true, pay: false }, grants, opens }],
});
const base = [{ to: "user", id: "a", role: "owner" }, { to: "group", id: "X", role: "viewer" }];
const link = role => ({ to: "anyone", id: "anyone with the link", role });

test("nobody loses access: ready", () => {
  const [r] = E.rehearse(small([...base, link("viewer")], [[-5, "a", 1], [-3, "b", 0]]), "public-patient", 90);
  assert.equal(r.outcome, "ready");
  assert.ok(!r.plan.some(g => g.to === "anyone"));
});
test("a coworker using only the link gets named access before the link goes", () => {
  const s = small([...base, link("viewer")], [[-5, "c", 0], [4, "c", 0]]);
  const res = E.rehearse(s, "public-patient", 90);
  assert.equal(res[0].outcome, "swap");
  const c = E.compare(s, res);
  assert.equal(c.cold.length, 1);
  assert.equal(c.rehearsed.length, 0);
});
test("an outside viewer means the owner is asked and nothing changes", () => {
  const [r] = E.rehearse(small([...base, link("viewer")], [[-5, "anonymous", 0]]), "public-patient", 90);
  assert.equal(r.outcome, "ask");
  assert.deepEqual(r.plan, r.file.grants);
});
test("opens older than the window are not seen, and day 0 is not history", () => {
  const s = small([...base, link("viewer")], [[-31, "c", 0], [0, "c", 0]]);
  assert.equal(E.rehearse(s, "public-patient", 30)[0].outcome, "ready");
  assert.equal(E.rehearse(s, "public-patient", 60)[0].outcome, "swap");
});
test("view only blocks an edit but not a view", () => {
  const s = small([...base, link("editor")], [[-5, "c", 0], [-4, "c", 1], [2, "c", 0]]);
  const [r] = E.rehearse(s, "public-view-only", 90);
  assert.equal(r.losers.length, 1);
  assert.equal(r.losers[0].opens, 1);
  assert.equal(E.blocked(r.file, r.after, s).length, 0);
});
test("every recorded open was allowed by the sharing at the time", () => {
  for (const f of co.files) for (const o of f.opens) assert.ok(E.allowed(f.grants, o, co), `${f.id} ${o}`);
});
test("no rule ever adds access for someone outside the company", () => {
  for (const rule of E.RULES) for (const r of E.rehearse(co, rule.id, 90)) {
    if (r.outcome === "ask") continue;
    const had = new Set(r.file.grants.map(g => g.id));
    for (const g of r.plan) assert.ok(had.has(g.id) || g.id in co.people);
  }
});
test("after a ready or swapped change the rule no longer picks the file", () => {
  for (const rule of E.RULES) for (const r of E.rehearse(co, rule.id, 90)) {
    if (r.outcome !== "ask") assert.ok(!rule.picks({ ...r.file, grants: r.plan }, co));
  }
});
