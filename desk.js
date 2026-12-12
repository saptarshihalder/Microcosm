import { compile, run, probeSet, verify, SCHEMAS } from "./brain.js";
import { DATA, groupOf, renderCase } from "./kernel.js";
import { DISTRACTOR, OPS, perturb } from "./noise.js";

function normal(text, lang) {
  const digits = DATA.digits[lang];
  return Array.from(text, (d) => (digits.includes(d) ? String(digits.indexOf(d)) : d))
    .join("")
    .replace(/ \(corrected from [^)]*\)/g, "")
    .replace(/(?<![A-Za-z])[0-9][0-9OlSB]*(?![A-Za-z0-9])/g, (t) =>
      t.replaceAll("O", "0").replaceAll("l", "1").replaceAll("S", "5").replaceAll("B", "8"),
    )
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/(\d)\.00(?!\d)/g, "$1");
}

export function ticketMatch({ document, question, lang }) {
  function single(text) {
    const parts = normal(text, lang).split(/\bPNR\b/i);
    if (parts.length !== 2) return null;
    return parts[1].match(/^\s*(\d{7,12})(?=\s|$)/)?.[1] ?? null;
  }
  const asked = single(question),
    printed = single(document);
  return !asked || !printed ? null : asked === printed;
}

export function copyPage(group, { document, question, lang }) {
  try {
    const L = DATA.lex[lang];
    const lines = normal(document, lang)
      .split(/\n| {6}/)
      .filter((l) => !DISTRACTOR.test(l));
    function numbers(line, n) {
      const values = (line.match(/\d+/g) || []).map(Number);
      if (values.length !== n || !values.every(Number.isSafeInteger)) throw Error("Ambiguous amount");
      return values;
    }
    function row(prefix, n = 1) {
      const rows = lines.filter((l) => l.trimStart().startsWith(prefix));
      if (rows.length !== 1) throw Error("Missing or repeated row");
      return numbers(rows[0].trimStart().slice(prefix.length), n);
    }
    const field = (label) => row(label + ":")[0];
    const optional = (prefix, n) =>
      lines.some((l) => l.trimStart().startsWith(prefix)) ? row(prefix, n) : Array(n).fill(0);
    const q = normal(question, lang);
    if (group === "balance") {
      const credits = [],
        debits = [];
      for (const line of lines.filter((l) => l.includes(" | "))) {
        const entry = line.split(" | ").at(-1);
        const bucket = entry.startsWith(L.debit + " ") ? debits : entry.startsWith(L.credit + " ") ? credits : null;
        if (!bucket) return null;
        bucket.push(numbers(entry, 1)[0]);
      }
      return credits.length + debits.length ? { opening: field(L.opening), credits, debits } : null;
    }
    if (group === "refund") {
      if (ticketMatch({ document, question, lang }) === null) return null;
      const [requested_pnr, hours_before] = numbers(q, 2);
      const ticket_pnr = row(L.ticket + " — PNR ")[0];
      const [tier1_hours, flat_per_passenger] = row("h > ", 2);
      const tiers = lines.filter((l) => l.includes(" < h ≤ ")).map((l) => numbers(l, 4));
      if (
        tiers.length !== 2 ||
        tiers[0][1] !== tier1_hours ||
        tiers[1][1] !== tiers[0][0] ||
        tiers.some((t) => t[3] !== flat_per_passenger)
      )
        return null;
      const fields = {
        requested_pnr,
        ticket_pnr,
        hours_before,
        tier1_hours,
        flat_per_passenger,
        tier2_hours: tiers[0][0],
        tier2_percent: tiers[0][2],
        tier3_hours: tiers[1][0],
        tier3_percent: tiers[1][2],
        passengers: field(L.passengers),
        base_fare: field(L.fare),
        concession: field(L.concession),
        reservation_fee: field(L.fee),
        total_paid: field(L.paid),
        clerkage_per_passenger: optional("Clerkage:", 1)[0],
      };
      if (fields.base_fare - fields.concession + fields.reservation_fee !== fields.total_paid) return null;
      return fields;
    }
    const tiers = lines.filter((l) => /^\s*(?:\d+–\d+|> \d+) /.test(l));
    if (tiers.length !== 3) return null;
    const [first, slab1_cap, slab1_rate] = numbers(tiers[0], 3);
    const [second, slab2_cap, slab2_rate] = numbers(tiers[1], 3);
    const [last, slab3_rate] = numbers(tiers[2], 2);
    if (first !== 1 || second !== slab1_cap + 1 || last !== slab2_cap) return null;
    const rates = { slab1_cap, slab2_cap, slab1_rate, slab2_rate, slab3_rate };
    if (group === "water")
      return {
        ...rates,
        kilolitres: field("Water used"),
        meter_rent: field("Meter rent"),
        sewerage_percent: field("Sewerage charge"),
      };
    if (group === "bill") {
      const [rebate_amount, rebate_days] = optional("Early payment rebate:", 2);
      return {
        ...rates,
        units: field(L.units),
        fixed_charge: field(L.fixed),
        due_day: field(L.due),
        pay_day: numbers(q, 1)[0],
        late_fee_per_day: field(L.late_fee),
        rebate_amount,
        rebate_days,
      };
    }
  } catch {}
  return null;
}

function* programs(group, extended) {
  if (group === "balance") {
    for (const a of ["+", "-"])
      for (const b of ["+", "-"]) yield "opening " + a + " sum(credits) " + b + " sum(debits)";
    return;
  }
  if (group === "refund") {
    for (const net of ["base_fare", "base_fare - concession"])
      for (const op of [">=", ">"])
        for (const round of ["round", "floor", "ceil"])
          for (const bound of ["min", "max"])
            for (const extra of extended
              ? ["0", "clerkage_per_passenger", "clerkage_per_passenger * passengers"]
              : ["0"]) {
              const cut = (i) => bound + "(fee, " + round + "(net * tier" + i + "_percent / 100))";
              yield "let net = " +
                net +
                "; let fee = flat_per_passenger * passengers; " +
                "let cut = hours_before " +
                op +
                " tier1_hours ? fee : hours_before " +
                op +
                " tier2_hours ? " +
                cut(2) +
                " : hours_before " +
                op +
                " tier3_hours ? " +
                cut(3) +
                " : net; " +
                "requested_pnr != ticket_pnr ? none : max(0, net - cut - " +
                extra +
                ")";
            }
    return;
  }
  const u = group === "water" ? "kilolitres" : "units";
  for (const delta of ["+", "-"]) {
    const base =
      "let charge = " +
      u +
      " * slab1_rate " +
      [1, 2]
        .map((i) => delta + " max(0, " + u + " - slab" + i + "_cap) * (slab" + (i + 1) + "_rate - slab" + i + "_rate)")
        .join(" ") +
      "; ";
    if (group === "water") {
      for (const rounding of ["ceil", "round", "floor"])
        for (const amount of ["charge + meter_rent", "charge"])
          yield base + "charge + meter_rent + " + rounding + "((" + amount + ") * sewerage_percent / 100)";
    } else {
      for (const late of ["due_day - pay_day", "pay_day - due_day"])
        for (const rebate of extended
          ? [
              "0",
              "(due_day - pay_day > rebate_days ? rebate_amount : 0)",
              "(due_day - pay_day >= rebate_days ? rebate_amount : 0)",
            ]
          : ["0"])
          yield base + "max(0, charge + fixed_charge + max(0, " + late + ") * late_fee_per_day - " + rebate + ")";
    }
  }
}

export function fit(group, examples, extended = false) {
  if (!examples.length) return null;
  let tried = 0;
  for (const program of programs(group, extended)) {
    tried++;
    const ast = compile(program);
    if (examples.every((c) => run(ast, c.fields) === c.truth)) return { program, tried };
  }
  return null;
}

const additions = { refund: "clerkage", bill: "rebate" };
function boundaryCases(cases) {
  const extra = [];
  const seen = new Set();
  for (const c of cases) {
    const r = c.spec.rules.rebate;
    if (c.spec.kind !== "bill" || !r || seen.has(c.spec.rules)) continue;
    seen.add(c.spec.rules);
    for (const offset of [-1, 0, 1]) {
      const payDay = c.spec.p.due - r.days + offset;
      const spec = { ...c.spec, p: { ...c.spec.p, payDay } };
      extra.push({ ...c, spec, fields: { ...c.fields, pay_day: payDay }, truth: renderCase(spec, spec.lang).truth });
    }
  }
  return cases.concat(extra);
}

export function train(group, seed, extended = false, prior = null) {
  const structure = extended ? [additions[group]] : [];
  const examples = boundaryCases(probeSet(group, seed, { worlds: 4, perWorld: 8, cover: true, structure }));
  const candidate = fit(group, examples, extended);
  if (!candidate) return null;
  const seeds = [...(prior?.seeds || []), { seed: (seed ^ 0x1b785afe) >>> 0, structure }];
  const checks = boundaryCases(seeds.flatMap((x) => probeSet(group, x.seed, { cover: true, structure: x.structure })));
  const v = verify(candidate.program, checks);
  if (!v.ok || !v.by.probe || !v.by.counterfactual) return null;
  if (group === "refund" && (!checks.some((c) => c.truth === "NONE") || !checks.some((c) => c.truth !== "NONE")))
    return null;
  const ast = compile(candidate.program);
  for (const [i, c] of checks.entries()) {
    const page = perturb(renderCase(c.spec, c.spec.lang), { seed: seed + i, ops: OPS });
    const fields = copyPage(group, page);
    if (!fields || run(ast, fields) !== c.truth) return null;
  }
  return {
    ...candidate,
    seeds,
    extended,
    examples: examples.length,
    verified: v.total,
    version: (prior?.version || 0) + 1,
  };
}

export function prepareDesk(w, tasks) {
  const desk = (w.life.desk ??= { since: w.day, skills: {}, paired: {} });
  for (const g of new Set(tasks.map((t) => groupOf(t.kind)))) {
    if (!Object.hasOwn(SCHEMAS, g)) continue;
    const prior = desk.skills[g];
    const extended = !!(prior?.extended || w.life.shifts?.some((s) => s.clauses?.includes(additions[g])));
    if (prior?.extended === extended) continue;
    const seed = (w.seed ^ Math.imul(w.day, 1580030173) ^ g.charCodeAt(0)) >>> 0;
    const skill = train(g, seed, extended, prior);
    if (skill) desk.skills[g] = { ...skill, day: w.day };
  }
  return desk;
}

export function issue(desk, { kind, document, question, lang }, result) {
  const page = { document, question, lang };
  const g = groupOf(kind);
  const skill = desk.skills[g];
  const decision = (parsed, source) => ({ parsed, source, changed: parsed !== result.parsed });
  if (result.reward === null) return decision(null, "offline");
  if (g === "refund") {
    const match = ticketMatch(page);
    if (match === false) return decision("NONE", "identifier");
    if (match === null) return decision(null, "review");
  }
  if (!skill) return decision(result.parsed, "original");
  const fields = copyPage(g, page);
  if (!fields || (!skill.extended && (fields.clerkage_per_passenger || fields.rebate_amount)))
    return decision(null, "review");
  const value = run(skill.program, fields);
  return { ...decision(value, "verified"), version: skill.version };
}

export function gradeDesk(desk, t, result) {
  const issued = issue(desk, t, result);
  issued.reward = result.reward === null ? null : Number(issued.parsed === t.truth);
  if (issued.reward === null) return issued;
  const key = JSON.stringify([t.kind, result.model]);
  const row = (desk.paired[key] ??= {
    kind: t.kind,
    model: result.model,
    n: 0,
    before: 0,
    after: 0,
    wins: 0,
    losses: 0,
    held: 0,
  });
  row.n++;
  row.before += result.reward;
  row.after += issued.reward;
  row.wins += Number(issued.reward > result.reward);
  row.losses += Number(issued.reward < result.reward);
  row.held += Number(issued.source === "review");
  return issued;
}
