// Document realism.
//
// The simulator prints clean, templated documents; a fixed regular expression could read every one of
// them. Real paperwork is messier: fields move around, receipts carry numbers nobody needs, amounts are
// written "Rs. 1,28,850/-", a clerk corrects a figure by hand, a scanner turns 0 into O, and one page
// mixes two numeral scripts. This module compiles a clean document into such a page.
//
// Every operation preserves the information needed to answer, so the ground truth does not change.
// Only the reading gets harder. Each document records which operations were applied, which lets the
// Discovery engine ask which kinds of mess hurt the Reader, and test it causally by rendering the same
// case with and without a single operation.
import {DATA} from "./kernel.js";

export const OPS = ["reorder", "layout", "distractor", "correction", "numerals", "grouping", "decimals", "currency", "ocr"];
export const OP_LABEL = {
  reorder: "fields printed in a different order",
  layout: "two fields flattened onto one line",
  distractor: "irrelevant numbers (consumer no., helpline, coach)",
  correction: "a hand-corrected figure",
  numerals: "mixed numeral scripts on one page",
  grouping: "Indian digit grouping (1,28,850)",
  decimals: "amounts written with paise (50.00)",
  currency: "Rs. / INR / -/ instead of ₹",
  ocr: "scanner confusions (O for 0, l for 1)"
};
export const DISTRACTOR = /^(Coach|Booked on|Helpline|Quota|Consumer no|Meter no|Sanctioned load|Branch code|IFSC|Customer ID|Statement page)\b/;

function prng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = n => Math.floor(next() * n);
  return next;
}

// Which operations to apply to one document: each independently, with probability `rate`.
export function sampleOps(seed, rate) {
  const r = prng(seed ^ 0x51ab1e);
  return OPS.filter(() => r() < rate);
}

const ascii = (s, D) => [...s].map(c => (D.includes(c) ? String(D.indexOf(c)) : c)).join("");
const native = (s, D) => s.replace(/[0-9]/g, d => D[Number(d)]);
const scriptOf = (s, D) => (D && [...s].some(c => D.includes(c)) ? "native" : "ascii");
const same = (value, like, D) => (scriptOf(like, D) === "native" ? native(String(value), D) : String(value));

function numberPattern(D) {
  const d = "0-9" + D;
  return new RegExp(`(?<![A-Za-z${d}])[${d}]+(?![A-Za-z${d}])`, "g");
}
const isRow = l => /\s\|\s/.test(l);
const movable = lines =>
  lines.map((l, i) => (i > 0 && l.trim() && !/^\s/.test(l) && l.includes(":") && !/:\s*$/.test(l) && !isRow(l) ? i : -1)).filter(i => i >= 0);

function shuffle(xs, r) {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = r.int(i + 1);
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

function groupIndian(digits) {
  if (digits.length <= 3) return digits;
  const head = digits.slice(0, -3), tail = digits.slice(-3);
  return head.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + tail;
}

const POOL = {
  refund: [r => `Coach: B${1 + r.int(8)} · Berth ${1 + r.int(71)}`, r => `Booked on: day ${1 + r.int(30)}`, () => "Helpline: 139",
    r => `Quota: GN · Ref ${1000 + r.int(8999)}/${10 + r.int(89)}`],
  bill: [r => `Consumer no: ${100000 + r.int(899999)}`, r => `Meter no: ${10000 + r.int(89999)}`, () => "Helpline: 1912",
    r => `Sanctioned load: ${1 + r.int(9)} kW`],
  balance: [r => `Branch code: ${1000 + r.int(8999)}`, r => `IFSC: SBIN000${1000 + r.int(8999)}`, r => `Customer ID: ${10000000 + r.int(89999999)}`,
    () => "Statement page 1 of 1"]
};

// Each operation takes the document's lines and returns new lines, or null when it does not apply.
const APPLY = {
  reorder(lines, {r}) {
    const idx = movable(lines);
    if (idx.length < 2) return null;
    const vals = shuffle(idx.map(i => lines[i]), r);
    if (vals.every((v, j) => v === lines[idx[j]])) [vals[0], vals[1]] = [vals[1], vals[0]];
    const out = [...lines];
    idx.forEach((i, j) => (out[i] = vals[j]));
    return out;
  },
  layout(lines, {r}) {
    const idx = movable(lines).filter(i => movable(lines).includes(i + 1));
    if (!idx.length) return null;
    const i = idx[r.int(idx.length)], out = [...lines];
    out.splice(i, 2, lines[i] + "      " + lines[i + 1]);
    return out;
  },
  distractor(lines, {r, group}) {
    const pool = shuffle([...(POOL[group] || POOL.bill)], r).slice(0, 2), out = [...lines];
    for (const make of pool) {
      const slots = [];
      for (let j = 1; j <= out.length; j++) if (j === out.length || (!/^\s/.test(out[j]) && !isRow(out[j]))) slots.push(j);
      out.splice(slots[r.int(slots.length)], 0, make(r));
    }
    return out;
  },
  correction(lines, {r, D, NUM}) {
    const idx = movable(lines).filter(i => (lines[i].match(NUM) || []).length === 1);
    if (!idx.length) return null;
    const i = idx[r.int(idx.length)], token = lines[i].match(NUM)[0], v = Number(ascii(token, D));
    let wrong = v;
    while (wrong === v || wrong < 0) wrong = v + (r() < 0.5 ? -1 : 1) * (1 + r.int(v >= 100 ? 40 : 9));
    const rupee = lines[i].includes("₹" + token) ? "₹" : "";
    const out = [...lines];
    out[i] = lines[i] + ` (corrected from ${rupee}${same(wrong, token, D)})`;
    return out;
  },
  numerals(lines, {r, D, NUM}) {
    if (!D) return null;
    let flips = 0;
    const out = lines.map(l => l.replace(NUM, tok => {
      if (r() >= 0.5) return tok;
      flips++;
      return scriptOf(tok, D) === "native" ? ascii(tok, D) : native(tok, D);
    }));
    return flips ? out : null;
  },
  grouping(lines, {D}) {
    let n = 0;
    const out = lines.map(l => l.replace(new RegExp(`₹([0-9${D}]{4,})(?![0-9${D}])`, "g"), (_, tok) => {
      n++;
      const g = groupIndian(ascii(tok, D));
      return "₹" + (scriptOf(tok, D) === "native" ? native(g, D) : g);
    }));
    return n ? out : null;
  },
  decimals(lines, {D}) {
    let n = 0;
    const out = lines.map(l => l.replace(new RegExp(`₹([0-9${D}][0-9${D},]*)(?![0-9${D}.])`, "g"), (_, tok) => {
      n++;
      return "₹" + tok + "." + same("00", tok, D);
    }));
    return n ? out : null;
  },
  currency(lines, {r, D}) {
    const style = r.int(4);
    let n = 0;
    const out = lines.map(l => l.replace(new RegExp(`₹([0-9${D}][0-9${D},.]*)`, "g"), (m, tok) => {
      if (r() >= 0.7) return m;
      n++;
      return ["Rs. " + tok, "Rs." + tok + "/-", "INR " + tok, tok + "/-"][style];
    }));
    return n ? out : null;
  },
  ocr(lines, {r}) {
    const map = {0: "O", 1: "l", 5: "S", 8: "B"};
    let n = 0;
    const out = lines.map((l, i) => i === 0 || n >= 2 ? l : l.replace(/(?<![A-Za-z0-9])[0-9]{2,}(?![A-Za-z0-9])/g, tok => {
      if (n >= 2 || r() >= 0.4) return tok;
      const t = [...tok].map((d, j) => (j > 0 && map[d] && r() < 0.6 ? map[d] : d)).join("");
      if (t === tok) return tok;
      n++;
      return t;
    }));
    return n ? out : null;
  }
};

// Apply the named operations (in canonical order) to a rendered case. The case keeps its truth.
export function perturb(task, {seed, ops}) {
  const D = DATA.digits[task.lang] || "";
  const group = task.kind === "canary_refund" ? "refund" : task.kind;
  const ctx = {r: prng(seed), D, NUM: numberPattern(D), group};
  let lines = String(task.document).split("\n");
  const applied = [];
  for (const op of OPS) {
    if (!ops.includes(op)) continue;
    const next = APPLY[op](lines, ctx);
    if (next) {
      lines = next;
      applied.push(op);
    }
  }
  const document = lines.join("\n");
  return {...task, document, prompt: document + "\n\n" + task.question + "\n" + DATA.instruction, noise: {seed, ops: applied}};
}

// The inverse used by tests: strips every operation's effect and returns the document's numbers.
export function numbersOf(document, lang) {
  const D = DATA.digits[lang] || "";
  const unOcr = s => s.replace(/(?<![A-Za-z])[0-9][0-9OlSB]*(?![A-Za-z0-9])/g, t => t.replace(/O/g, "0").replace(/l/g, "1").replace(/S/g, "5").replace(/B/g, "8"));
  return document.split("\n").flatMap(l => l.split(/ {6}/))
    .filter(l => !DISTRACTOR.test(l))
    .map(l => unOcr(ascii(l.replace(/ \(corrected from [^)]*\)/, ""), D)).replace(/(\d),(?=\d)/g, "$1").replace(/(\d)\.00(?!\d)/g, "$1"))
    .flatMap(l => l.match(/(?<![A-Za-z0-9])\d+(?![A-Za-z0-9])/g) || [])
    .map(Number)
    .sort((a, b) => a - b);
}
