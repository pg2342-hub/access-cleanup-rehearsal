/* Writes docs/data.json (company, Claude's labels, live sample ids, reading score) and results/rehearsal.json.
   node scripts/build_page.js */
const fs = require("node:fs");
const path = require("node:path");
const E = require("../docs/engine.js");
const at = p => path.join(__dirname, "..", p);
const read = p => JSON.parse(fs.readFileSync(at(p)));

const raw = read("data/company.json"), labels = read("data/labels.json"), summary = read("results/summary.json");
const files = raw.files.map(f => ({ id: f.id, name: f.name, dept: f.dept, owner: f.owner, text: f.text, labels: labels[f.id],
  grants: f.grants, opens: f.opens }));
fs.writeFileSync(at("docs/data.json"), JSON.stringify({ ...raw, files, live: read("docs/live_files.json"),
  reading: { files: summary.files, runs: summary.right_each_run, tricky: raw.files.filter(f => f.tricky).length,
    cost: summary.cost_usd_total } }) + "\n");

const table = {};
for (const [who, co] of [["claude_labels", E.withLabels(raw, labels)], ["answer_key", E.withLabels(raw)]]) {
  table[who] = E.RULES.flatMap(r => [30, 60, 90].map(days => {
    const res = E.rehearse(co, r.id, days), c = E.compare(co, res);
    const people = l => new Set(l.map(o => o[2]).filter(w => w !== "anonymous")).size;
    return { rule: r.id, days, files: res.length, ready: c.ready, access_first: c.swap, ask_owner: c.held, files_changed: c.changed,
      refused_at_once: c.cold.length, people_refused_at_once: people(c.cold), refused_rehearsed: c.rehearsed.length,
      people_refused_rehearsed: people(c.rehearsed), refused_at_once_on_files_left_with_owner: c.onHeld.length };
  }));
}
fs.writeFileSync(at("results/rehearsal.json"), JSON.stringify(table, null, 1) + "\n");
console.table(table.claude_labels);
