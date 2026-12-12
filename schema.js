// Self-designed intake forms.
//
// By default the model is not handed an intake form. It reads a few solved documents and designs its
// own: the printed values a clerk must copy to compute the answer. Two checks keep that design honest,
// and neither calls a model:
//
//   provenance   A field must be a value the document actually prints. Over several reads, the values
//                the Reader copied for a field are matched against every place in the simulator's record
//                of the document (a fare, a slab cap, the list of debits...). A field is grounded when one
//                place explains (nearly) all of them. Grounding yields exact field values for any new
//                document, including documents from worlds with rewritten rules, so the verifier can test
//                programs written against a form nobody wrote by hand.
//
//   sufficiency  Two documents whose grounded fields are identical must have the same answer. If they do
//                not, no program over this form can be right on both: the form is missing something. The
//                pair is shown to the model, which must add fields. Counterfactual worlds make this bite:
//                a tariff that never changes in town (a fixed charge) still varies there, so a form that
//                leaves it out is caught before a policy shock exposes it.
//
// Forms only grow. A revision keeps every existing field, so skills written against an earlier version
// keep running, and old documents simply read 0 for a clause they never printed.

const NAME = /^[a-z][a-z0-9_]{1,39}$/;
export const MIN_EVIDENCE = 3, MIN_REFUTE = 8, MIN_AGREEMENT = 0.75, MAX_FIELDS = 24;
const ANSWER_PATHS = new Set(["p.refund", "p.amount", "p.status", "p.paid"]);

// ---- prompts ------------------------------------------------------------------------------------
const show = d => [d.document, d.question, "Correct answer: " + d.truth].join("\n");

export function inductionPrompt(docs, form = null, conflict = null) {
  const lines = [
    "You are setting up a service desk. Below are solved documents of one kind.",
    "Design the intake form a clerk fills in before computing the answer: the printed values that must be copied.",
    "Rules:",
    "- One field per printed value: amounts, counts, days, thresholds, rates, percentages, and the identifier asked about.",
    "- Include every rule printed on the document (rates, caps, fees, thresholds), even if it looks constant: tariffs change.",
    "- Never include a value that has to be calculated; the answer itself is never a field.",
    "- Fields must be generic: the same form must fit every document of this kind, so never one field per line, date or row.",
    "- When a document lists a varying number of similar amounts, use one list field for each kind of amount.",
    "- Field names: lowercase snake_case. Say in the description where the value is printed.",
    ""
  ];
  docs.forEach((d, i) => lines.push("Document " + (i + 1) + ":", show(d), ""));
  if (form) {
    lines.push("The current form is:", JSON.stringify(form.fields), "Keep every existing field unchanged.");
    if (conflict) {
      lines.push("", "These two documents give identical values for every field of the current form, yet their answers differ:",
        show(conflict.a), "", show(conflict.b), "",
        "They differ only here:", ...conflict.diff.map(([x, y]) => "  " + x + "   versus   " + y),
        "Add a field for the printed value that explains the difference.");
    }
    lines.push("");
  }
  lines.push('Reply with JSON only: {"title": "...", "fields": {"name": {"description": "...", "type": "number" or "list"}}}');
  return lines.join("\n");
}

export function parseForm(text, prior = null) {
  const raw = String(text ?? "");
  const a = raw.indexOf("{"), b = raw.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  let obj;
  try { obj = JSON.parse(raw.slice(a, b + 1)); } catch { obj = null; }
  // A reply cut off by the token limit still carries its complete field entries; keep those.
  if (!obj?.fields) {
    const entries = [...raw.matchAll(/"([a-z][a-z0-9_]{1,39})"\s*:\s*\{\s*"description"\s*:\s*"([^"]*)"\s*,\s*"type"\s*:\s*"(\w+)"\s*\}/g)];
    if (!entries.length) return null;
    obj = {title: (raw.match(/"title"\s*:\s*"([^"]*)"/) || [])[1], fields: Object.fromEntries(entries.map(m => [m[1], {description: m[2], type: m[3]}]))};
  }
  const src = obj?.fields && typeof obj.fields === "object" ? obj.fields : null;
  if (!src) return null;
  const fields = {...(prior?.fields || {})}, lists = new Set(prior?.lists || []);
  for (const [k, v] of Object.entries(src)) {
    const name = String(k).trim();
    if (!NAME.test(name) || fields[name] || Object.keys(fields).length >= MAX_FIELDS) continue;
    const spec = typeof v === "string" ? {description: v} : v || {};
    if (/^(string|text|boolean)$/i.test(String(spec.type || ""))) continue;   // the desk computes with numbers only
    fields[name] = String(spec.description || name).slice(0, 160);
    if (/list|array/i.test(String(spec.type || ""))) lists.add(name);
  }
  const added = Object.keys(fields).filter(k => !prior?.fields?.[k]);
  if (!added.length) return null;
  return {title: String(obj.title || prior?.title || "Document").slice(0, 80), fields, lists: [...lists].filter(k => fields[k]), added};
}

// ---- provenance -----------------------------------------------------------------------------------
// Every numeric place in a case's record, plus the lists the passbook prints and the slab starts the
// tariff prints (cap + 1). Class-indexed tariffs are also exposed through the ticket's class.
export function sourcesOf(spec) {
  const out = new Map();
  const walk = (v, path) => {
    if (ANSWER_PATHS.has(path)) return;
    if (typeof v === "number" && Number.isFinite(v)) out.set(path, v);
    else if (Array.isArray(v)) {
      if (path === "p.win") return;
      v.forEach((x, i) => walk(x, path + "." + i));
    } else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, path + "." + k);
  };
  walk(spec.p, "p");
  walk(spec.rules, "rules");
  const cls = spec.p?.cls;
  for (const [k, v] of Object.entries(spec.rules || {})) if (v && typeof v === "object" && !Array.isArray(v) && typeof v[cls] === "number") out.set(`rules.${k}.@cls`, v[cls]);
  for (const key of ["slabs", "water.slabs"]) {
    const slabs = key.split(".").reduce((o, k) => o?.[k], spec.rules);
    if (Array.isArray(slabs)) slabs.forEach(([cap], i) => { if (cap != null) out.set(`rules.${key}.${i}.0+1`, cap + 1); });
  }
  if (Array.isArray(spec.p?.win)) {
    for (const j of [2, 3]) {
      out.set(`p.win.*.${j}`, spec.p.win.map(r => r[j]));
      out.set(`p.win.*.${j}>0`, spec.p.win.map(r => r[j]).filter(x => x > 0));
    }
  }
  return out;
}

// Paths that only exist once a clause is printed read 0 before it.
const OPTIONAL = ["rules.clerkage", "rules.rebate.amount", "rules.rebate.days"];
export function valueAt(spec, path) {
  const v = sourcesOf(spec).get(path);
  return v === undefined && OPTIONAL.includes(path) ? 0 : v;
}

const clone = x => JSON.parse(JSON.stringify(x));
const groupOf = k => (k === "canary_refund" ? "refund" : k);

// Set one scalar place in a copy of the record. Passbook rows keep their running balance consistent.
export function setPath(spec, path, value) {
  const s = clone(spec);
  if (path === "p.opening" && s.p.win) {
    const d = value - s.p.opening;
    s.p.opening = value;
    s.p.win.forEach(r => (r[4] += d));
    return s;
  }
  const row = path.match(/^p\.win\.(\d+)\.([23])$/);
  if (row) {
    const k = Number(row[1]), j = Number(row[2]), d = value - s.p.win[k][j];
    s.p.win[k][j] = value;
    for (let i = k; i < s.p.win.length; i++) s.p.win[i][4] += j === 3 ? d : -d;
    return s;
  }
  const keys = path.split(".").map(k => (k === "@cls" ? s.p.cls : k));
  let o = s;
  for (const k of keys.slice(0, -1)) o = o?.[k];
  if (!o || typeof o[keys.at(-1)] !== "number") return null;
  o[keys.at(-1)] = value;
  return s;
}

// Scalar places a value could be copied from: the record's numbers, the @cls aliases, passbook cells.
function scalarPaths(spec) {
  const paths = [...sourcesOf(spec).keys()].filter(p => !p.includes("*") && !p.endsWith("+1"));
  (spec.p?.win || []).forEach((r, k) => { if (r[2]) paths.push(`p.win.${k}.2`); if (r[3]) paths.push(`p.win.${k}.3`); });
  return paths;
}

function sensible(spec) {
  const r = spec.rules, g = groupOf(spec.kind), ok = xs => xs.every(x => Number.isInteger(x) && x >= 0);
  if (g === "refund") { const t = r.tiers; return t[0][0] > t[1][0] && t[1][0] > t[2][0] && t[2][0] >= 1 && t[1][1] <= 100 && t[2][1] <= 100 && ok([spec.p.hours, spec.p.pax]) && spec.p.pax >= 1; }
  const slabs = g === "water" ? r.water.slabs : g === "bill" ? r.slabs : null;
  if (slabs) return slabs[0][0] >= 1 && slabs[0][0] < slabs[1][0] && ok(slabs.flat().filter(x => x !== null));
  return ok(spec.p.win.flatMap(x => [x[2], x[3]])) && spec.p.opening >= 0;
}

// Places whose value is printed on (or asked about in) the document: changing them changes the text.
// Cached by shape, because which places are printed depends on the kind of document, not on its numbers.
const printedCache = new Map();
export function printedPaths(spec, render) {
  const paths = scalarPaths(spec);
  const key = [spec.kind, spec.p?.cls, spec.lang, ...paths.filter(p => !p.startsWith("p.win."))].join("|");
  if (printedCache.has(key)) return printedCache.get(key);
  const base = render(spec, spec.lang);
  const text = d => d.document + "\n" + d.question;
  const out = new Set(sourcesOf(spec).keys());
  for (const p of paths) {
    if (p.startsWith("p.win.")) continue;
    const alt = setPath(spec, p, (valueAt(spec, p) ?? 0) + 7919);
    let changed = true;
    try { changed = !alt || text(render(alt, spec.lang)) !== text(base); } catch {}
    if (!changed) { out.delete(p); out.delete(p + "+1"); }
  }
  if (printedCache.size > 500) printedCache.clear();
  printedCache.set(key, out);
  return out;
}

const sameValue = (a, b) => Array.isArray(a) || Array.isArray(b)
  ? Array.isArray(a) && Array.isArray(b) && a.length === b.length && [...a].sort((x, y) => x - y).every((x, i) => x === [...b].sort((x, y) => x - y)[i])
  : a === b;

// reads: [{spec, fields, truth}] where fields were copied by the Reader with this form.
export function ground(form, reads, render) {
  const prepared = reads.filter(r => r.spec?.p && r.fields).map(r => {
    const src = sourcesOf(r.spec), printed = printedPaths(r.spec, render), cands = [];
    for (const p of OPTIONAL) if (!src.has(p) && (p==="rules.clerkage"?groupOf(r.spec.kind)==="refund":r.spec.kind==="bill")) src.set(p, 0);
    for (const [p, x] of src) if (printed.has(p) || OPTIONAL.includes(p)) cands.push([p, x]);
    return {fields: r.fields, truth: r.truth, cands};
  });
  const out = {};
  for (const f of Object.keys(form.fields)) {
    const tally = new Map();
    let evidence = 0, answer = 0, asked = 0;
    for (const r of prepared) {
      if (f in r.fields) asked++;
      const v = r.fields[f];
      if (v == null || (Array.isArray(v) && !form.lists?.includes(f))) continue;
      evidence++;
      if (sameValue(v, r.truth)) answer++;
      for (const [p, x] of r.cands) if (sameValue(x, v)) tally.set(p, (tally.get(p) || 0) + 1);
    }
    const best = Math.max(0, ...tally.values());
    const paths = [...tally].filter(([, n]) => n === best && best > 0).map(([p]) => p).sort();
    const agreement = evidence ? best / evidence : 0;
    // Grounding takes MIN_EVIDENCE agreeing reads; refuting a field takes MIN_REFUTE, so a Reader that
    // misreads one script now and then cannot sink a field the form needs.
    let status = "pending";
    if (evidence >= MIN_EVIDENCE && answer / evidence >= MIN_AGREEMENT) status = "answer";
    else if (evidence >= MIN_EVIDENCE && agreement >= MIN_AGREEMENT) status = "grounded";
    else if (evidence >= MIN_REFUTE) status = "ungrounded";
    else if (asked - evidence >= MIN_EVIDENCE + 2) status = "unread";   // the Reader never finds a number for it
    out[f] = {status, paths: paths.slice(0, 6), agreement: Math.round(agreement * 100) / 100, evidence, asked};
  }
  return out;
}

// Field values for a case under a grounded form. A field grounded to several places that disagree on
// this case cannot be scored; the case is then left out (null).
export function goldFor(grounding, spec) {
  const fields = {};
  for (const [f, g] of Object.entries(grounding)) {
    if (g.status !== "grounded") continue;
    const vals = g.paths.map(p => valueAt(spec, p));
    if (vals.some(v => v === undefined)) return null;
    if (vals.some(v => !sameValue(v, vals[0]))) return null;
    fields[f] = Array.isArray(vals[0]) ? [...vals[0]] : vals[0];
  }
  return fields;
}

// A counterfactual minimal pair: the same document with one printed value changed, whose answer changes
// while every grounded field stays the same. Its existence proves the form is missing that value.
export function minimalPair(grounding, specs, render) {
  for (const spec of specs) {
    let a;
    try { a = render(spec, spec.lang); } catch { continue; }
    const g0 = goldFor(grounding, spec);
    if (!g0) continue;
    const printed = printedPaths(spec, render);
    const keyVals = [spec.p.hours, spec.p.units, spec.p.kl, spec.p.payDay, spec.p.due].filter(Number.isFinite);
    for (const path of scalarPaths(spec)) {
      if (!path.startsWith("p.win.") && !printed.has(path)) continue;
      const v = valueAt(spec, path) ?? spec.p.win?.[Number(path.split(".")[2])]?.[Number(path.split(".")[3])];
      const tries = new Set([v + 1, v - 1, v + 5, v + 13, 2 * v + 1, Math.floor(v / 2), ...keyVals.flatMap(x => [x - 1, x, x + 1])]);
      for (const x of tries) {
        if (x === v || x < 0 || !Number.isInteger(x)) continue;
        const s = setPath(spec, path, x);
        if (!s || !sensible(s)) continue;
        let b;
        try { b = render(s, spec.lang); } catch { continue; }
        if (b.truth === a.truth) continue;
        const g1 = goldFor(grounding, s);
        if (!g1 || JSON.stringify(g1) !== JSON.stringify(g0)) continue;
        const la = (a.document + "\n" + a.question).split("\n"), lb = (b.document + "\n" + b.question).split("\n");
        const diff = la.map((l, i) => [l, lb[i]]).filter(([l, m]) => l !== m);
        return {path, a: {document: a.document, question: a.question, truth: a.truth}, b: {document: b.document, question: b.question, truth: b.truth}, diff};
      }
    }
  }
  return null;
}

// The part of a form a program may use: grounded fields only.
export function usableForm(form, grounding) {
  const fields = Object.fromEntries(Object.entries(form.fields).filter(([k]) => grounding?.[k]?.status === "grounded"));
  return {title: form.title, fields, lists: (form.lists || []).filter(k => fields[k])};
}

// What the Reader is asked to copy: every field not already shown to be ungroundable.
export function readingForm(form, grounding) {
  const keep = k => !["ungrounded", "answer", "unread"].includes(grounding?.[k]?.status);
  const fields = Object.fromEntries(Object.entries(form.fields).filter(([k]) => keep(k)));
  return {title: form.title, fields, lists: (form.lists || []).filter(k => fields[k])};
}
