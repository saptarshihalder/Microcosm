// The Discovery engine.
//
// Every simulated day the lab mines the AI's own interaction log for regularities nobody wrote down
// (a script that confuses the Reader, a route that wins, a rule change that hurts), and registers the
// strongest as falsifiable hypotheses before it has seen the data that will judge them.
//
// Rules that keep the lab honest:
//   1. Exploration uses Benjamini-Hochberg across every test with enough data that day (q < 0.10).
//   2. A registered hypothesis is decided ONCE, with a sample size fixed at registration, using only
//      observations from days after its registration. No optional stopping, no peeking.
//   3. Reading hypotheses are decided by a controlled experiment: the same document is rendered in the
//      suspect script and in a control script (or with and without one kind of mess), both are read, and
//      the discordant pairs are sign-tested.
//   4. Every outcome is kept, refuted and inconclusive ones included, so the replication rate of the
//      lab's own exploratory findings is itself a published measurement.
import {DATA} from "./kernel.js";
import {SCHEMAS} from "./brain.js";
import {OPS, OP_LABEL} from "./noise.js";

export const ALPHA = 0.05, FDR = 0.10, MAX_NEW = 2, MAX_OPEN = 12, EXPIRE = 150, AFTER_SHOCK = 10;
export const EXPERIMENT_TARGET = 6, EXPERIMENT_CAP = 40;

const LANG = {bn:"Bengali",hi:"Hindi",mr:"Marathi",gu:"Gujarati",pa:"Punjabi",or:"Odia",ta:"Tamil",te:"Telugu",kn:"Kannada",ml:"Malayalam"};
const TASK = {refund:"railway refund",bill:"electricity bill",balance:"passbook",water:"water bill"};
const GROUPS = Object.keys(SCHEMAS);
const groupOf = k => k === "canary_refund" ? "refund" : k;
const human = f => f.replaceAll("_", " ");
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// ---- exact tests --------------------------------------------------------------------------------
const LF = [0];
const lf = n => { while (LF.length <= n) LF.push(LF.at(-1) + Math.log(LF.length)); return LF[n]; };
const lc = (n, k) => k < 0 || k > n ? -Infinity : lf(n) - lf(k) - lf(n - k);
// One-sided Fisher exact test that the in-group event rate exceeds the out-group rate.
export function fisher(a, b, c, d) {
  const n1 = a + b, n2 = c + d, k = a + c;
  let p = 0;
  for (let x = a; x <= Math.min(n1, k); x++) p += Math.exp(lc(n1, x) + lc(n2, k - x) - lc(n1 + n2, k));
  return Math.min(1, p);
}
// One-sided exact sign test on discordant pairs.
export function signTest(wins, losses) {
  const n = wins + losses;
  let p = 0;
  for (let x = wins; x <= n; x++) p += Math.exp(lc(n, x) - n * Math.LN2);
  return Math.min(1, p);
}
export function bh(ps) {
  const m = ps.length, order = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), q = Array(m);
  let low = 1;
  for (let r = m; r >= 1; r--) { const [p, i] = order[r - 1]; low = Math.min(low, p * m / r); q[i] = low; }
  return q;
}

// ---- hypothesis families ----------------------------------------------------------------------------
// Each observation: {day, kind, lang, reward, route, wrong: [field]|null, native, plain, noise: [op]|null}
// ctx.fields lists, per document type, the fields of the form in use (hand-written or self-designed).
const regular = o => o.kind !== "canary_refund" && o.reward != null;
export const FAMILIES = {
  language: {
    test: "fisher",
    each: () => GROUPS.flatMap(grp => DATA.langs.map(lang => ({grp, lang}))),
    rows: (obs, h) => obs.filter(o => groupOf(o.kind) === h.grp && regular(o)).map(o => [o.lang === h.lang, o.reward === 0]),
    say: h => `${LANG[h.lang]} ${TASK[h.grp]} documents are answered wrongly more often than other languages`
  },
  misread: {
    test: "fisher", confirm: "experiment", event: (wrong, h) => wrong.includes(h.field),
    each: ctx => GROUPS.flatMap(grp => (ctx.fields?.[grp] || Object.keys(SCHEMAS[grp].fields)).flatMap(field => DATA.langs.map(lang => ({grp, lang, field})))),
    rows: (obs, h) => obs.filter(o => groupOf(o.kind) === h.grp && Array.isArray(o.wrong) && (!o.measured || o.measured.includes(h.field))).map(o => [o.lang === h.lang, o.wrong.includes(h.field)]),
    say: h => `The Reader miscopies “${human(h.field)}” more often in ${LANG[h.lang]} ${TASK[h.grp]} documents`
  },
  noise: {
    test: "fisher", confirm: "experiment", event: wrong => wrong.length > 0,
    each: () => GROUPS.flatMap(grp => OPS.map(op => ({grp, op}))),
    rows: (obs, h) => obs.filter(o => groupOf(o.kind) === h.grp && Array.isArray(o.wrong) && Array.isArray(o.noise)).map(o => [o.noise.includes(h.op), o.wrong.length > 0]),
    say: h => `${TASK[h.grp][0].toUpperCase() + TASK[h.grp].slice(1)} documents with ${OP_LABEL[h.op]} are misread more often`
  },
  numerals: {
    test: "fisher",
    each: () => GROUPS.map(grp => ({grp})),
    rows: (obs, h) => obs.filter(o => groupOf(o.kind) === h.grp && Array.isArray(o.wrong)).map(o => [!!o.native, o.wrong.length > 0]),
    say: h => `${TASK[h.grp][0].toUpperCase() + TASK[h.grp].slice(1)} documents printed in native numerals are misread more often than ones printed in 0–9`
  },
  shock: {
    test: "fisher",
    each: () => ["free", "skill"].map(route => ({route})),
    rows: (obs, h, ctx) => obs.filter(o => o.route === h.route && regular(o)).map(o => [ctx.afterShock(o.day), o.reward === 0]),
    say: h => `${h.route === "skill" ? "Skill-routed" : "Free-form"} answers fail more often in the ${AFTER_SHOCK} days after a tariff change`
  },
  context: {
    test: "sign",
    each: () => GROUPS.map(grp=>({grp})),
    pairs: (obs,h) => obs.filter(o=>groupOf(o.kind)===h.grp && o.route==="free" && o.plain!=null && regular(o)).map(o=>[o.reward,o.plain]),
    say: h => "Examples or tips improve free-form answers on "+TASK[h.grp]+" documents"
  },
  route: {
    test: "sign",
    each: () => GROUPS.map(grp => ({grp})),
    pairs: (obs, h) => obs.filter(o => groupOf(o.kind) === h.grp && o.route === "skill" && o.plain != null && o.reward != null).map(o => [o.reward, o.plain]),
    say: h => `On the same ${TASK[h.grp]} documents, the verified-skill route beats the same model answering alone`
  }
};
export const keyOf = (family, h) => [family, h.grp, h.lang, h.field, h.route, h.op].filter(Boolean).join(":");

export function measure(family, h, obs, ctx) {
  const fam = FAMILIES[family];
  if (fam.test === "sign") {
    const pairs = fam.pairs(obs, h);
    const wins = pairs.filter(([a, b]) => a === 1 && b === 0).length, losses = pairs.filter(([a, b]) => a === 0 && b === 1).length;
    return {test: "sign", pairs: pairs.length, wins, losses, n: wins + losses, effect: pairs.length ? (wins - losses) / pairs.length : 0,
      p: signTest(wins, losses), eligible: pairs.length >= 8};
  }
  const rows = fam.rows(obs, h, ctx);
  let a = 0, b = 0, c = 0, d = 0;
  for (const [inside, event] of rows) inside ? (event ? a++ : b++) : (event ? c++ : d++);
  const rin = a + b ? a / (a + b) : 0, rout = c + d ? c / (c + d) : 0;
  return {test: "fisher", a, b, c, d, n: a + b, rate_in: rin, rate_out: rout, effect: rin - rout, p: fisher(a, b, c, d),
    eligible: a + b >= 8 && c + d >= 8};
}

const context = (shocks, fields) => ({fields, afterShock: day => shocks.some(s => day >= s && day < s + AFTER_SHOCK)});
const paramsOf = h => ({grp: h.grp ?? null, lang: h.lang ?? null, field: h.field ?? null, route: h.route ?? null, op: h.op ?? null});

// Decide registered hypotheses, then mine and register new ones. Pure: the caller persists the result.
export function labStep({day, obs, open = [], known = new Set(), experiments = [], shocks = [], fields = null}) {
  const ctx = context(shocks, fields), decisions = [];
  for (const h of open) {
    const fam = FAMILIES[h.family], params = h.params;
    if (fam.confirm === "experiment") {
      const mine = experiments.filter(e => e.hypothesis === h.id);
      const hit = wrong => fam.event(wrong, params);
      const wins = mine.filter(e => hit(e.wrong_lang) && !hit(e.wrong_control)).length;
      const losses = mine.filter(e => !hit(e.wrong_lang) && hit(e.wrong_control)).length;
      const stats = {test: "experiment", trials: mine.length, wins, losses, n: wins + losses, p: signTest(wins, losses)};
      if (wins + losses >= h.target) decisions.push({id: h.id, status: stats.p < ALPHA ? "confirmed" : signTest(losses,wins) < ALPHA ? "refuted" : "inconclusive", stats});
      else if (mine.length >= EXPERIMENT_CAP) decisions.push({id: h.id, status: "inconclusive", stats: {...stats, note: "too few discordant pairs"}});
      else if (day - h.day > EXPIRE) decisions.push({id: h.id, status: "inconclusive", stats});
      continue;
    }
    const fresh = obs.filter(o => o.day > h.day);
    const stats = measure(h.family, params, fresh, ctx);
    const enough = stats.eligible && stats.n >= h.target;
    delete stats.eligible;
    if (enough) {
      const reverse = stats.test === "sign" ? signTest(stats.losses, stats.wins) : fisher(stats.c, stats.d, stats.a, stats.b);
      decisions.push({id: h.id, status: stats.p < ALPHA && stats.effect > 0 ? "confirmed" :
        reverse < ALPHA && stats.effect < 0 ? "refuted" : "inconclusive", stats});
    }
    else if (day - h.day > EXPIRE) decisions.push({id: h.id, status: "inconclusive", stats});
  }
  const candidates = [];
  for (const [family, fam] of Object.entries(FAMILIES)) for (const h of fam.each(ctx)) {
    const stats = measure(family, h, obs, ctx);
    if (stats.eligible) candidates.push({family, h, key: keyOf(family, h), stats});
  }
  const q = bh(candidates.map(c => c.stats.p));
  candidates.forEach((c, i) => { c.q = q[i]; delete c.stats.eligible; });
  const room = Math.max(0, MAX_OPEN - open.length + decisions.length);
  // Eligibility depends on sample size only, so every test that could have been reported counts towards BH.
  const register = candidates.filter(c => c.q < FDR && c.stats.effect > 0 && !known.has(c.key))
    .sort((x, y) => x.q - y.q || y.stats.effect - x.stats.effect).slice(0, Math.min(MAX_NEW, room))
    .map(c => ({key: c.key, family: c.family, params: paramsOf(c.h), statement: FAMILIES[c.family].say(c.h),
      explore: {...c.stats, q: c.q, tests: candidates.length},
      target: FAMILIES[c.family].confirm === "experiment" ? EXPERIMENT_TARGET : c.stats.test === "sign" ? clamp(c.stats.n, 6, 20) : clamp(c.stats.n, 8, 30)}));
  return {decisions, register, tests: candidates.length};
}

// The open reading hypothesis that most needs evidence today.
export function nextExperiment(open, experiments) {
  const count = id => experiments.filter(e => e.hypothesis === id).length;
  return open.filter(h => FAMILIES[h.family]?.confirm === "experiment").sort((a, b) => count(a.id) - count(b.id) || a.id - b.id)[0] || null;
}
export function controlLanguage(lang, day, id) {
  const others = DATA.langs.filter(l => l !== lang);
  return others[(day * 7 + id) % others.length];
}

export function labSummary(hyps) {
  const n = s => hyps.filter(h => h.status === s).length;
  const decided = n("confirmed") + n("refuted");
  return {registered: hyps.length, testing: n("testing"), confirmed: n("confirmed"), refuted: n("refuted"), inconclusive: n("inconclusive"),
    replication: decided ? n("confirmed") / decided : null};
}
