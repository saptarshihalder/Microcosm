// Microcosm's learning engine.
//
// The model does not learn by changing weights. It learns by building a library of small,
// verified programs ("skills") and a memory of reading mistakes:
//
//   document ──► Reader (LLM extracts printed values) ──► fields ──► Skill (verified program) ──► answer
//                     ▲                                                  ▲
//                     │ reading exemplars (wrong fields, after grading)   │ Forge: LLM proposes a program,
//                     └────────────────────────────────────────────────── │ the simulator verifies it on replayed
//                                                                        │ cases and counterfactual worlds, and
//                                                                        │ returns a counterexample when it fails.
//
// A skill enters the library only if it reproduces every case it is checked against, including worlds
// whose fees, thresholds and slabs were changed at random. A replacement must pass every case its
// predecessor passed, so admitted knowledge cannot be forgotten.

import {DATA,createWorld,stepDay,makeTask,groupOf,rint} from "./kernel.js";

export const NONE = "NONE";

// ---------------------------------------------------------------------------------------------
// Intake forms: what the Reader must copy from each kind of document.
// ---------------------------------------------------------------------------------------------
export const SCHEMAS = {
  refund: {
    title: "Railway ticket and cancellation request",
    fields: {
      requested_pnr: "PNR number named in the question",
      ticket_pnr: "PNR number printed on the ticket",
      passengers: "number of passengers",
      base_fare: "base fare in rupees",
      concession: "concession in rupees",
      reservation_fee: "reservation fee in rupees",
      total_paid: "total amount paid in rupees",
      hours_before: "hours before departure when the ticket is cancelled (from the question)",
      flat_per_passenger: "flat cancellation charge per passenger in rupees",
      tier1_hours: "hour threshold of the first cancellation rule (h > this)",
      tier2_hours: "lower hour threshold of the second rule",
      tier2_percent: "percentage deducted under the second rule",
      tier3_hours: "lower hour threshold of the third rule",
      tier3_percent: "percentage deducted under the third rule"
    }
  },
  bill: {
    title: "Electricity bill and payment date",
    fields: {
      units: "units consumed",
      slab1_cap: "last unit of the first price slab",
      slab1_rate: "rupees per unit in the first slab",
      slab2_cap: "last unit of the second price slab",
      slab2_rate: "rupees per unit in the second slab",
      slab3_rate: "rupees per unit above the second slab",
      fixed_charge: "fixed charge in rupees",
      due_day: "last day for payment",
      pay_day: "day of payment named in the question",
      late_fee_per_day: "late fee per day in rupees"
    }
  },
  balance: {
    title: "Bank passbook",
    fields: {
      opening: "opening balance in rupees",
      credits: "list of every credited amount in rupees",
      debits: "list of every debited amount in rupees"
    },
    lists: ["credits", "debits"]
  }
};

// The values a perfect Reader would copy, taken from the simulator's own record of the document.
export function goldFields(spec) {
  const {kind, p, rules: r} = spec;
  const g = groupOf(kind);
  if (g === "refund") return {
    requested_pnr: p.asked, ticket_pnr: p.pnr, passengers: p.pax, base_fare: p.fare, concession: p.conc,
    reservation_fee: p.fee, total_paid: p.total, hours_before: p.hours, flat_per_passenger: r.flat_cancel[p.cls],
    tier1_hours: r.tiers[0][0], tier2_hours: r.tiers[1][0], tier2_percent: r.tiers[1][1],
    tier3_hours: r.tiers[2][0], tier3_percent: r.tiers[2][1]
  };
  if (g === "bill") return {
    units: p.units, slab1_cap: r.slabs[0][0], slab1_rate: r.slabs[0][1], slab2_cap: r.slabs[1][0],
    slab2_rate: r.slabs[1][1], slab3_rate: r.slabs[2][1], fixed_charge: r.fixed, due_day: p.due,
    pay_day: p.payDay, late_fee_per_day: r.late_fee
  };
  return {
    opening: p.opening,
    credits: p.win.filter(l => l[3] > 0).map(l => l[3]),
    debits: p.win.filter(l => l[2] > 0).map(l => l[2])
  };
}

// ---------------------------------------------------------------------------------------------
// Skill language: arithmetic over fields, no loops, no property access, no host objects.
//   let net = base_fare - concession;
//   requested_pnr != ticket_pnr ? none : max(0, net - flat_per_passenger * passengers)
// ---------------------------------------------------------------------------------------------
const FUNCS = {
  min: (...a) => Math.min(...a.map(num)), max: (...a) => Math.max(...a.map(num)),
  floor: x => Math.floor(num(x)), ceil: x => Math.ceil(num(x)), round: x => Math.round(num(x)),
  abs: x => Math.abs(num(x)),
  sum: a => list(a).reduce((s, x) => s + num(x), 0), len: a => list(a).length
};
const KEYWORDS = new Set(["let", "none", "true", "false"]);
function num(x) { if (typeof x !== "number" || !Number.isFinite(x)) throw Error("expected a number"); return x; }
function list(x) { if (!Array.isArray(x)) throw Error("expected a list"); return x; }

function tokenize(src) {
  if (typeof src !== "string" || src.length > 2000) throw Error("program too long");
  const re = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|==|!=|&&|\|\||[-+*/%<>()?:!,;=]))/y;
  const out = [];
  let i = 0;
  for (;;) {
    re.lastIndex = i;
    const rest = src.slice(i);
    if (!rest.trim()) break;
    const m = re.exec(src);
    if (!m) throw Error("unexpected text near '" + rest.trim().slice(0, 12) + "'");
    i = re.lastIndex;
    out.push(m[1] ? {t: "num", v: Number(m[1])} : m[2] ? {t: "id", v: m[2]} : {t: "op", v: m[3]});
    if (out.length > 800) throw Error("program too long");
  }
  return out;
}

export function compile(src) {
  const toks = tokenize(String(src).replace(/\/\/[^\n]*/g, ""));
  let k = 0, depth = 0;
  const peek = v => toks[k] && toks[k].v === v && toks[k].t !== "num";
  const take = v => { if (!peek(v)) throw Error("expected '" + v + "'"); k++; };
  const deeper = f => { if (++depth > 80) throw Error("program too deep"); const r = f(); depth--; return r; };
  function primary() {
    const t = toks[k++];
    if (!t) throw Error("unexpected end of program");
    if (t.t === "num") return {n: t.v};
    if (t.t === "op" && t.v === "(") { const e = expr(); take(")"); return e; }
    if (t.t === "id") {
      if (t.v === "none") return {none: true};
      if (t.v === "true" || t.v === "false") return {n: t.v === "true" ? 1 : 0};
      if (peek("(")) {
        if (!Object.hasOwn(FUNCS, t.v)) throw Error("unknown function " + t.v);
        k++;
        const args = [];
        if (!peek(")")) do args.push(expr()); while (peek(",") && ++k);
        take(")");
        return {call: t.v, args};
      }
      return {ref: t.v};
    }
    throw Error("unexpected '" + t.v + "'");
  }
  const unary = () => deeper(() => peek("-") ? (k++, {op: "neg", a: unary()}) : peek("!") ? (k++, {op: "not", a: unary()}) : primary());
  function binary(next, ops) {
    return () => {
      let a = next();
      while (toks[k] && toks[k].t === "op" && ops.includes(toks[k].v)) { const op = toks[k++].v; a = {op, a, b: next()}; }
      return a;
    };
  }
  const mul = binary(unary, ["*", "/", "%"]);
  const add = binary(mul, ["+", "-"]);
  const cmp = binary(add, ["<", "<=", ">", ">=", "==", "!="]);
  const and = binary(cmp, ["&&"]);
  const or = binary(and, ["||"]);
  function expr() {
    return deeper(() => {
      const c = or();
      if (!peek("?")) return c;
      k++;
      const a = expr();
      take(":");
      return {op: "?", c, a, b: expr()};
    });
  }
  const lets = [];
  while (peek("let")) {
    k++;
    const name = toks[k++];
    if (!name || name.t !== "id" || KEYWORDS.has(name.v) || Object.hasOwn(FUNCS, name.v)) throw Error("bad variable name");
    take("=");
    lets.push([name.v, expr()]);
    take(";");
  }
  const body = expr();
  if (peek(";")) k++;
  if (k !== toks.length) throw Error("unexpected '" + toks[k].v + "'");
  return {lets, body, source: String(src)};
}

function evalNode(n, env, budget) {
  if (++budget.steps > 20000) throw Error("program ran too long");
  if ("n" in n) return n.n;
  if (n.none) return NONE;
  if (n.ref) {
    if (!Object.hasOwn(env, n.ref)) throw Error("unknown field " + n.ref);
    const v = env[n.ref];
    if (v === null || v === undefined) throw Error("field " + n.ref + " was not read");
    return v;
  }
  if (n.call) return FUNCS[n.call](...n.args.map(a => evalNode(a, env, budget)));
  const a = () => evalNode(n.a, env, budget), b = () => evalNode(n.b, env, budget);
  switch (n.op) {
    case "neg": return -num(a());
    case "not": return a() ? 0 : 1;
    case "?": return evalNode(n.c, env, budget) ? a() : b();
    case "&&": return a() && b() ? 1 : 0;
    case "||": return a() || b() ? 1 : 0;
    case "==": return a() === b() ? 1 : 0;
    case "!=": return a() !== b() ? 1 : 0;
  }
  const x = num(a()), y = num(b());
  switch (n.op) {
    case "+": return x + y;
    case "-": return x - y;
    case "*": return x * y;
    case "/": if (y === 0) throw Error("division by zero"); return x / y;
    case "%": if (y === 0) throw Error("division by zero"); return x % y;
    case "<": return x < y ? 1 : 0;
    case "<=": return x <= y ? 1 : 0;
    case ">": return x > y ? 1 : 0;
    case ">=": return x >= y ? 1 : 0;
  }
  throw Error("bad operator");
}

export function run(program, fields) {
  const ast = typeof program === "string" ? compile(program) : program;
  const env = Object.create(null);
  Object.assign(env, fields);
  const budget = {steps: 0};
  for (const [name, e] of ast.lets) env[name] = evalNode(e, env, budget);
  const v = evalNode(ast.body, env, budget);
  if (v === NONE) return NONE;
  if (typeof v !== "number" || !Number.isFinite(v)) throw Error("result is not a number");
  if (!Number.isInteger(v)) throw Error("result " + v + " is not a whole number of rupees");
  return v;
}

// ---------------------------------------------------------------------------------------------
// Counterfactual worlds: the same town with its tariffs rewritten at random.
// ---------------------------------------------------------------------------------------------
const pick = (st, xs) => xs[rint(st, 0, xs.length - 1)];
const step = (st, lo, hi, by = 1) => lo + by * rint(st, 0, Math.floor((hi - lo) / by));

export function mutateRules(base, st, scope = "all") {
  const r = JSON.parse(JSON.stringify(base));
  if (scope === "all") {
    r.rate_km = {SL: step(st, 1, 2), "3A": step(st, 2, 4)};
    r.res_fee = {SL: step(st, 10, 40, 5), "3A": step(st, 30, 80, 5)};
    r.senior_pct = step(st, 30, 50, 5);
    r.due_days = step(st, 7, 15);
  }
  r.flat_cancel = {SL: step(st, 40, 120, 10), "3A": step(st, 120, 300, 10)};
  const t0 = pick(st, [36, 48, 60, 72]), t1 = pick(st, [6, 12, 18, 24]), t2 = pick(st, [2, 3, 4]);
  const p1 = step(st, 10, 40, 5), p2 = step(st, p1 + 5, 75, 5);
  r.tiers = [[t0, 0], [t1, p1], [t2, p2]];
  const c1 = step(st, 50, 150, 25), c2 = c1 + step(st, 100, 300, 50);
  const r1 = step(st, 2, 5), r2 = r1 + step(st, 1, 4), r3 = r2 + step(st, 1, 5);
  r.slabs = [[c1, r1], [c2, r2], [null, r3]];
  r.fixed = step(st, 20, 100, 10);
  r.late_fee = step(st, 5, 25, 5);
  return r;
}

const kindsFor = g => g === "refund" ? ["refund", "canary_refund"] : [g];

// Fresh cases with known answers. Odd-numbered worlds use rewritten tariffs.
export function probeSet(group, seed, {worlds = 6, perWorld = 14} = {}) {
  const out = [], seen = new Set();
  for (let k = 0; k < worlds; k++) {
    const s = (seed + 104729 * (k + 1)) >>> 0;
    const w = createWorld(s);
    const counterfactual = k % 2 === 1;
    if (counterfactual) w.rules = mutateRules(w.rules, {s: (s ^ 0x9e3779b9) | 0});
    const days = 34 + 4 * k;
    for (let d = 0; d < days; d++) stepDay(w);
    const kinds = kindsFor(group);
    let n = 0;
    for (let salt = 1; salt <= perWorld * 4 && n < perWorld; salt++) {
      const t = makeTask(w, kinds[salt % kinds.length], salt);
      if (!t) continue;
      const key = t.record + "|" + JSON.stringify(goldFields(t));
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({fields: goldFields(t), truth: t.truth, source: counterfactual ? "counterfactual" : "probe"});
      n++;
    }
  }
  return out;
}

export function verify(program, cases) {
  let ast;
  try { ast = compile(program); } catch (e) { return {ok: false, passed: 0, total: cases.length, error: "Syntax: " + e.message}; }
  let passed = 0, counterexample = null;
  const by = {};
  for (const c of cases) {
    let got;
    try { got = run(ast, c.fields); } catch (e) { got = "error: " + e.message; }
    const good = got === c.truth;
    const s = by[c.source] ||= {passed: 0, total: 0};
    s.total++;
    if (good) { passed++; s.passed++; }
    else if (!counterexample || (c.source === "counterfactual" && counterexample.source !== "counterfactual")) {
      counterexample = {fields: c.fields, expected: c.truth, got, source: c.source};
    }
  }
  return {ok: passed === cases.length && cases.length > 0, passed, total: cases.length, by, counterexample};
}

// ---------------------------------------------------------------------------------------------
// Prompts and parsers.
// ---------------------------------------------------------------------------------------------
const show = v => v === NONE ? "NONE" : JSON.stringify(v);

export function synthesisPrompt(group, examples, feedback, hints = [], prior = null) {
  const s = SCHEMAS[group];
  const lines = [
    "You are writing a small program for a town service desk that handles: " + s.title + ".",
    "The program receives these fields, already copied from the document:",
    ...Object.entries(s.fields).map(([k, d]) => "- " + k + ": " + d),
    "",
    "Language: numbers, field names, + - * / (exact division) %, < <= > >= == !=, && || !, a ? b : c,",
    "functions min max floor ceil round abs sum len, and the word none (the requested record does not exist).",
    "You may write lines of the form `let name = expression;` before the final expression.",
    "The final expression is the answer in whole rupees, or none.",
    "Tariffs, thresholds and fees change between documents. Read every rule from the fields and never hard-code an amount.",
    "",
    "Solved examples (fields → correct answer):",
    ...examples.map(e => JSON.stringify(e.fields) + " → " + show(e.truth))
  ];
  if (hints.length) lines.push("", "Hints from visitors (verified to help on held-out cases): " + JSON.stringify(hints));
  if (prior) lines.push("", "The current library program is below. It failed on a real case, so improve it:", prior);
  if (feedback) {
    lines.push("", "Your previous program:", feedback.program || "(none)");
    if (feedback.error) lines.push("It did not compile: " + feedback.error);
    else if (feedback.counterexample) {
      const c = feedback.counterexample;
      lines.push("It passed " + feedback.passed + " of " + feedback.total + " checks. It failed on " +
        JSON.stringify(c.fields) + ": expected " + show(c.expected) + " but produced " + show(c.got) + ".");
    }
  }
  lines.push("", "Reply with the program only, between <program> and </program>.");
  return lines.join("\n");
}

export function extractProgram(text) {
  const t = String(text ?? "");
  const m = t.match(/<program>([\s\S]*?)<\/program>/i) || t.match(/```(?:\w+)?\n([\s\S]*?)```/);
  const src = (m ? m[1] : "").trim();
  return src.length && src.length <= 2000 ? src : null;
}

export function readerPrompt(group, task, exemplar = null) {
  const s = SCHEMAS[group];
  const keys = Object.entries(s.fields).map(([k, d]) => "  \"" + k + "\": " + (s.lists?.includes(k) ? "[numbers]" : "number") + "   // " + d);
  const lines = [
    "Copy values from the document into JSON. Do not calculate anything; copy what is printed.",
    "Write numbers with ASCII digits 0-9, without ₹ or commas. Use exactly these keys:",
    "{", ...keys, "}"
  ];
  if (exemplar) lines.push("", "A correctly copied example:", exemplar.document, exemplar.question, "→ " + JSON.stringify(exemplar.fields));
  lines.push("", "Document:", task.document, task.question, "", "Reply with the JSON object only.");
  return lines.join("\n");
}

const DIGITS = Object.values(DATA.digits);
function asciiDigits(s) {
  let out = String(s);
  for (const d of DIGITS) out = out.replace(new RegExp("[" + d + "]", "g"), c => String(d.indexOf(c)));
  return out;
}
function toNumber(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const s = asciiDigits(v).replace(/[₹,\s]|Rs\.?|INR/gi, "");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

export function parseFields(text, group) {
  const s = SCHEMAS[group];
  const raw = asciiDigits(String(text ?? "")).replace(/\/\/[^\n]*/g, "");
  const a = raw.indexOf("{"), b = raw.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  let obj;
  try { obj = JSON.parse(raw.slice(a, b + 1)); } catch { return null; }
  if (!obj || typeof obj !== "object") return null;
  const out = {};
  for (const k of Object.keys(s.fields)) {
    if (s.lists?.includes(k)) out[k] = Array.isArray(obj[k]) ? obj[k].map(toNumber).filter(x => x !== null) : null;
    else out[k] = toNumber(obj[k]);
  }
  return out;
}

export function compareFields(read, gold) {
  const wrong = [];
  for (const [k, v] of Object.entries(gold)) {
    const r = read?.[k];
    const same = Array.isArray(v)
      ? Array.isArray(r) && r.length === v.length && [...r].sort((x, y) => x - y).every((x, i) => x === [...v].sort((x, y) => x - y)[i])
      : r === v;
    if (!same) wrong.push(k);
  }
  const total = Object.keys(gold).length;
  return {score: total ? (total - wrong.length) / total : 0, wrong};
}

// Counterexample-guided synthesis: propose, verify, feed back the failure, repeat.
export async function forge(llm, group, examples, cases, {rounds = 3, hints = [], prior = null} = {}) {
  const log = [];
  let feedback = null;
  for (let round = 1; round <= rounds; round++) {
    const started = Date.now();
    let reply;
    try { reply = await llm(synthesisPrompt(group, examples, feedback, hints, prior)); }
    catch { log.push({round, program: null, ok: false, passed: 0, total: cases.length, error: "Model unavailable", ms: Date.now() - started}); break; }
    const program = extractProgram(reply.text);
    const v = program ? verify(program, cases) : {ok: false, passed: 0, total: cases.length, error: "No program in reply"};
    log.push({round, program, ...v, model: reply.model, ms: Date.now() - started});
    if (v.ok) return {program, log, verification: v};
    feedback = {program, ...v};
  }
  return {program: null, log};
}

// Reference programs. They are not given to the model; tests use them to prove the verifier is sound.
export const REFERENCE = {
  refund: `let net = base_fare - concession;
let flat = flat_per_passenger * passengers;
let deduct = hours_before > tier1_hours ? flat
  : hours_before > tier2_hours ? max(flat, floor(net * tier2_percent / 100))
  : hours_before > tier3_hours ? max(flat, floor(net * tier3_percent / 100))
  : net;
requested_pnr != ticket_pnr ? none : max(0, net - deduct)`,
  bill: `let a = min(units, slab1_cap) * slab1_rate;
let b = max(0, min(units, slab2_cap) - slab1_cap) * slab2_rate;
let c = max(0, units - slab2_cap) * slab3_rate;
a + b + c + fixed_charge + late_fee_per_day * max(0, pay_day - due_day)`,
  balance: `opening + sum(credits) - sum(debits)`
};
