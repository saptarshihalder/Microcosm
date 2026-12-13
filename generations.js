import { pay, rint } from "./kernel.js";
import { roles } from "./agency.js";

export const ADULTHOOD = 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const event = (w, c, detail) => w.life.events.push({ kind: "care", i: c.i, detail });
const total = (items, f) => items.reduce((s, x) => s + f(x), 0);
export const wealth = (w, c) => w.bal[c.acct] + total(c.mind?.family || [], (x) => (x.acct ? w.bal[x.acct] : 0));

export function mature(w, c) {
  const m = c.mind,
    s = w.life.community;
  for (const x of m.family) {
    if (x.acct || w.day + 1 - x.born < ADULTHOOD) continue;
    const id = (s.nextAdult = (s.nextAdult || 0) + 1);
    const rng = { s: (w.seed ^ Math.imul(x.born + 1, 1597334677) ^ Math.imul(c.i + 1, 3812015801)) >>> 0 };
    x.acct = "A" + id;
    w.bal[x.acct] = 0;
    x.generation ??= (m.generation || 1) + 1;
    x.risk = clamp(m.risk + rint(rng, -3, 3), 1, 9);
    x.solidarity = clamp(m.preferences[3] + rint(rng, -4, 4), 1, 15);
    x.energy = 95;
    x.turns = 0;
    x.experience = roles.map((j) => [0, Math.round(0.5 * (m.values[j] ?? 40) + rint(rng, 12, 30))]);
    x.talent = roles.map(() => rint(rng, -12, 12));
    event(w, c, "Resident " + x.acct + " came of age in home " + (c.i + 1) + " and opened an account.");
  }
}

export function work(w, c, x) {
  const l = w.life,
    m = c.mind;
  const short = Math.max(0, 1 + m.family.length - c.food);
  const options = roles.map((role, j) => {
    const [n, value] = x.experience[j];
    const demand = role === "Grower" ? clamp((60 - l.stock) / 2, -50, 35) : 0;
    const energy = j === 0 ? 12 : 6 + j;
    const score = value + demand + (4 * x.risk) / Math.sqrt(1 + n) - 2 * Math.max(0, 26 + energy - x.energy);
    return { role, j, energy, score };
  });
  options.push({ role: "Rest", j: -1, energy: -35, score: (80 - x.energy) * 0.85 + (100 - x.health) / 2 });
  const { role, j, energy } = options.sort((a, b) => b.score - a.score)[0];
  x.energy = clamp(x.energy - energy, 0, 100);
  x.job = role;
  x.turns++;
  let income = 0;
  if (j >= 0) {
    if (!j) {
      const portions = Math.max(
        0,
        Math.min(110 - l.stock, { Storm: 1, Heat: 3, Clear: 5, Rain: 7 }[l.weather] + Math.floor(x.talent[j] / 8)),
      );
      l.harvest += portions;
      l.stock += portions;
      l.produced += portions;
      income = Math.min(w.bal.MARKET, 12 * portions);
    } else income = Math.min(w.bal["@EMPLOYER"], 45 + x.talent[j] + Math.min(15, Math.floor(x.experience[j][0] / 5)));
    if (income) pay(w, j ? "@EMPLOYER" : "MARKET", x.acct, income, j ? "shift" : "produce", role);
    const row = x.experience[j];
    row[0]++;
    row[1] = Math.round(0.75 * row[1] + 0.25 * income);
  }
  x.income = income;
  const budget = w.bal[x.acct],
    target = l.price * (12 - x.risk);
  const rent = Math.min(budget, short || budget > target || x.solidarity >= 7 ? l.price : Math.floor(l.price / 2));
  if (rent) pay(w, x.acct, c.acct, rent, "contribution", "household");
  x.contribution = rent;
  x.goal = short
    ? "Fund dinner"
    : budget <= target
      ? "Save ₹" + target
      : "Build experience in " + (role === "Rest" ? "a new role" : role);
  if (budget - rent >= target + l.price && x.solidarity >= 7) {
    const other = w.citizens
      .filter((a) => a !== c && a.food <= a.mind.family.length && w.bal[a.acct] < l.price)
      .sort((a, b) => a.health - b.health)[0];
    if (other) {
      const gift = l.price - w.bal[other.acct];
      pay(w, x.acct, other.acct, gift, "aid", "dinner");
      x.goal = "Fund dinner at home " + (other.i + 1);
    }
  }
}

export function estate(w, c, x) {
  if (!x.acct) return;
  if (w.bal[x.acct]) pay(w, x.acct, c.acct, w.bal[x.acct], "inheritance", x.acct);
  delete w.bal[x.acct];
}

export function succeed(w, c) {
  const m = c.mind,
    s = w.life.community;
  if (w.day - (m.since || 0) < 420) return;
  const x = m.family.find((a) => a.acct && a.health > 0);
  if (!x) return;
  estate(w, c, x);
  m.family = m.family.filter((a) => a !== x);
  s.deaths++;
  s.successions = (s.successions || 0) + 1;
  m.since = w.day;
  m.generation = x.generation;
  m.head = x.acct;
  m.risk = x.risk;
  m.preferences[3] = x.solidarity;
  m.energy = x.energy;
  if (x.leisure) m.leisure = x.leisure;
  else delete m.leisure;
  c.health = x.health;
  m.model = x.experience.map(([n, v]) => [n, v - 40, 0, 0]);
  if (m.checkpoint) m.checkpoint = m.model.map((r) => r.slice());
  m.values = Object.fromEntries(x.experience.map(([, v], j) => [roles[j], v]));
  m.visits = Object.fromEntries(x.experience.map(([n], j) => [roles[j], n]));
  m.policy = null;
  m.repertoire = [];
  m.episodes = [];
  m.next = [];
  m.needs = [0, 0, 0, 0, 0, 0];
  m.project = null;
  m.training = null;
  m.planUntil = 0;
  m.memory = [{ day: w.day, text: x.acct + " inherited home " + (c.i + 1) + "." }];
  event(
    w,
    c,
    "After a death, " + x.acct + " took charge of home " + (c.i + 1) + " in generation " + x.generation + ".",
  );
}
