/* The rehearsal engine. No network, no dependencies: the page, the tests and the reports all use this file.
   A file has grants (who may open it) and opens [day, who, edited]. Day 0 is the day the rule is turned on. */
(function (root) {
  const RANK = { viewer: 1, editor: 2, owner: 3 };

  const RULES = [
    { id: "public-patient", name: "Remove public links from files with patient data",
      picks: f => f.labels.patient && f.grants.some(g => g.to === "anyone"),
      change: gs => gs.filter(g => g.to !== "anyone") },
    { id: "personal-email", name: "Remove personal email accounts from files with patient or pay data",
      picks: (f, co) => (f.labels.patient || f.labels.pay) && f.grants.some(g => isPersonal(g, co)),
      change: (gs, co) => gs.filter(g => !isPersonal(g, co)) },
    { id: "pay-team-only", name: "Limit pay and tax files to people named on them and the team that owns them",
      picks: f => f.labels.pay && f.grants.some(g => g.to === "anyone" || g.to === "domain"),
      change: gs => gs.filter(g => g.to !== "anyone" && g.to !== "domain") },
    { id: "public-view-only", name: "Make every public edit link view only",
      picks: f => f.grants.some(g => g.to === "anyone" && g.role === "editor"),
      change: gs => gs.map(g => g.to === "anyone" ? { ...g, role: "viewer" } : g) },
  ];

  function isPersonal(g, co) { return g.to === "user" && g.id.endsWith("@" + co.personal); }

  /* The strongest role these grants give this person: 0 none, 1 view, 2 edit, 3 own. */
  function level(grants, who, co) {
    let best = 0;
    for (const g of grants) {
      const hit = g.to === "anyone" ||
        (g.to === "domain" && who in co.people) ||
        (g.to === "group" && who in co.people && co.people[who].dept === g.id) ||
        (g.to === "user" && g.id === who);
      if (hit) best = Math.max(best, RANK[g.role]);
    }
    return best;
  }
  const allowed = (grants, open, co) => level(grants, open[1], co) >= (open[2] ? 2 : 1);

  /* What one rule would do to one file, judged only from opens in the last `days` days. */
  function rehearseFile(f, rule, co, days) {
    const after = rule.change(f.grants, co);
    const lost = f.opens.filter(o => o[0] >= -days && o[0] < 0 && !allowed(after, o, co));
    const by = new Map();
    for (const o of lost) {
      const e = by.get(o[1]) || { who: o[1], opens: 0, last: -999, edited: false };
      e.opens++; e.last = Math.max(e.last, o[0]); e.edited = e.edited || !!o[2];
      by.set(o[1], e);
    }
    const losers = [...by.values()].sort((a, b) => b.opens - a.opens || (a.who < b.who ? -1 : 1));
    const outside = losers.some(l => !(l.who in co.people));
    const outcome = !losers.length ? "ready" : outside ? "ask" : "swap";
    /* swap: give the coworkers who use the file their own access first, then make the change */
    const plan = outcome === "ready" ? after : outcome === "ask" ? f.grants
      : after.concat(losers.map(l => ({ to: "user", id: l.who, role: l.edited ? "editor" : "viewer" })));
    return { file: f, after, losers, outcome, plan };
  }

  function rehearse(co, ruleId, days) {
    const rule = RULES.find(r => r.id === ruleId);
    return co.files.filter(f => rule.picks(f, co)).map(f => rehearseFile(f, rule, co, days));
  }

  /* Opens in the 30 days after day 0 that a set of grants would refuse. */
  function blocked(f, grants, co) { return f.opens.filter(o => o[0] >= 0 && !allowed(grants, o, co)); }

  /* Turned on at once, against the rehearsed version. The two are compared on the files both change;
     what turning it on would refuse on the files left with their owner is counted apart. */
  function compare(co, results) {
    const cold = [], rehearsed = [], onHeld = [];
    for (const r of results) {
      for (const o of blocked(r.file, r.after, co)) (r.outcome === "ask" ? onHeld : cold).push([r.file.id, ...o]);
      if (r.outcome !== "ask") for (const o of blocked(r.file, r.plan, co)) rehearsed.push([r.file.id, ...o]);
    }
    const n = k => results.filter(r => r.outcome === k).length;
    return { cold, rehearsed, onHeld, ready: n("ready"), swap: n("swap"), held: n("ask"), changed: n("ready") + n("swap") };
  }

  /* Attach labels: Claude's reading, or the answer key when checking the engine alone. */
  function withLabels(co, labels) {
    return { ...co, files: co.files.map(f => ({ ...f, labels: labels ? labels[f.id] : f.truth })) };
  }

  const api = { RULES, level, allowed, rehearse, rehearseFile, blocked, compare, withLabels };
  if (typeof module !== "undefined") module.exports = api; else root.Engine = api;
})(typeof window !== "undefined" ? window : globalThis);
