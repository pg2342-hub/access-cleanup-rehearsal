/* Writes drive/Code.gs: the template plus ten sample files picked from the rehearsal of the public link rule.
   node scripts/make_drive.js */
const fs = require("node:fs");
const path = require("node:path");
const E = require("../docs/engine.js");
const at = p => path.join(__dirname, "..", p);
const raw = JSON.parse(fs.readFileSync(at("data/company.json")));
const labels = fs.existsSync(at("data/labels.json")) ? JSON.parse(fs.readFileSync(at("data/labels.json"))) : null;
const res = E.rehearse(E.withLabels(raw, labels), "public-patient", 90).filter(r => r.file.text);
const take = (o, n) => res.filter(r => r.outcome === o).slice(0, n);
const picked = [...take("ready", 5), ...take("swap", 3), ...take("ask", 2)];
const samples = picked.map(r => ({ id: r.file.id, name: r.file.name, ready: r.outcome === "ready",
  text: "SAMPLE FILE. Every person and detail below is made up.\n\n" + r.file.text + "\n" }));
const out = fs.readFileSync(at("drive/Code.gs.tmpl"), "utf8").replace("/*SAMPLES*/", () => JSON.stringify(samples, null, 2));
fs.writeFileSync(at("drive/Code.gs"), out);
fs.writeFileSync(at("docs/live_files.json"), JSON.stringify(picked.map(r => r.file.id)) + "\n");
console.log(picked.map(r => `${r.file.id} ${r.outcome} ${r.file.name}`).join("\n"));
