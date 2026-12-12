const limit = (n, a, b) => Math.min(b, Math.max(a, n));

export function recall(m, p, price, day) {
  let mass = 0,
    impact = 0,
    strongest = 0,
    origin = null;
  for (const [when, job, store, rest, stall, give, cost, people, value] of m.episodes || []) {
    const distance =
      3 * (job !== p.job) +
      3 * (rest !== p.rest) +
      Math.abs(store - p.store) +
      (stall !== p.stall) +
      Math.abs(give - p.give) +
      Math.abs(price - cost) / 12 +
      Math.abs(people - m.family.length);
    const weight = 1 / ((1 + distance * distance) * (1 + (day - when) / 45));
    impact += value * weight;
    mass += weight;
    if (Math.abs(value * weight) > strongest) {
      strongest = Math.abs(value * weight);
      origin = when;
    }
  }
  return { day: origin, effect: Math.round((100 * impact) / (0.5 + mass)) / 100 };
}

export function record(w, c, income, missed, gifts, sold) {
  const m = c.mind,
    p = m.policy,
    price = w.life.price;
  const surprise = (income - m.decision.top[0].pay) / 12 + 2 * gifts + sold - 10 * missed - (m.energy < 18 ? 4 : 0);
  const sample = [
    w.day,
    p.job,
    p.store,
    p.rest,
    p.stall,
    p.give,
    price,
    m.family.length,
    Math.round(limit(surprise, -12, 8) * 10) / 10,
  ];
  const episodes = (m.episodes ??= []);
  if (episodes.length >= 12) {
    const salience = (x) => (1 + Math.abs(x[8])) / (1 + (w.day - x[0]) / 25);
    const weakest = episodes.reduce((a, b) => (salience(a) < salience(b) ? a : b));
    episodes.splice(episodes.indexOf(weakest), 1);
  }
  episodes.push(sample);
}

export function project(w, c, weights) {
  const m = c.mind,
    size = 1 + m.family.length,
    day = w.day + 1,
    price = w.life.price;
  const old = m.project;
  const candidates = w.citizens.filter((x) => x !== c && x.food < 2 * (1 + x.mind.family.length));
  const priority = (x) =>
    30 * (x.food < 1 + x.mind.family.length) +
    4 * (1 + x.mind.family.length - x.food) +
    (m.ties[x.i] || 0) +
    (x.i === c.friend ? 5 : 0) +
    (100 - x.health) / 5 +
    (w.bal[x.acct] < x.reserve ? 10 : 0);
  const partner = candidates.reduce((a, b) => (!a || priority(b) > priority(a) ? b : a), null);
  const risk = (m.episodes || []).filter((x) => x[8] < -3).length;
  const stock = limit(Math.ceil((10 - m.risk + risk) / 4) + (w.life.stock < 48 ? 1 : 0), size, 4);
  const savings = Math.min(m.target, (size * price + 30) * (30 - (w.day % 30)) + price * stock + 20 * (c.delays || 0));
  const cash = w.bal[c.acct];
  const aims = [
    ["stock", stock, (weights[1] * Math.max(0, stock - c.food)) / size],
    ["save", savings, weights[0] * Math.max(0, 1 - cash / savings) * 4],
    ["energy", Math.min(100, 55 + 3 * (10 - m.risk)), (weights[2] * Math.max(0, 60 - m.energy)) / 40],
  ];
  if (partner && c.food > (partner.food <= partner.mind.family.length ? size : 2 * size))
    aims.push(["give", partner.i, weights[3] * (1 + Math.min(3, priority(partner) / 6))]);
  if (m.enterprise) aims.push(["sell", m.enterprise.sales + 1, weights[4] * (1 + m.enterprise.idle / 6)]);
  const reached = ([k, v]) =>
    ({
      stock: c.food >= v,
      earn: cash >= v,
      save: cash >= v,
      energy: m.energy >= v,
      give: m.lastGift?.to === v && m.lastGift.day >= old?.start,
      sell: m.enterprise?.sales >= v,
    })[k];
  if (old && old.targets.every(reached)) m.completed = (m.completed || 0) + 1;
  else if (
    old &&
    old.until >= day &&
    c.health >= 60 &&
    c.food >= size &&
    old.targets.every(([k, v]) => k !== "give" || candidates.some((x) => x.i === v))
  )
    return old;
  const targets = aims
    .filter((x) => x[2] > 0)
    .sort((a, b) => b[2] - a[2])
    .slice(0, 2)
    .map(([k, v]) => [k, v]);
  if (!targets.length) targets.push(["earn", cash + Math.round(price * (1 + m.risk / 4))]);
  return { start: day, until: day + limit(Math.ceil((10 - m.risk) / 3), 1, 3), targets };
}

export function describeProject(plan) {
  return plan.targets
    .map(
      ([k, v]) =>
        ({
          stock: "Stock " + v + " meals",
          save: "Save ₹" + v,
          earn: "Reach ₹" + v,
          energy: "Recover to " + v + " energy",
          give: "Feed home " + (v + 1),
          sell: "Reach " + v + " stall sales",
        })[k],
    )
    .join(" + ");
}

export function trip(w, c) {
  const m = c.mind,
    day = w.day + 1,
    cash = w.bal[c.acct];
  const held = w.bookings.find((b) => b.i === c.i && b.status === "booked");
  if (held) {
    const abandoned =
      held.course &&
      c.job !== held.course.job &&
      m.values[held.course.job] != null &&
      m.values[held.course.job] + held.course.bonus < m.decision.top[0].pay;
    if (held.dep > day && (abandoned || cash < c.reserve || c.health < 50 || c.wait >= held.dep - w.day))
      return { cancel: true, pnr: held.pnr };
    return null;
  }
  if (c.wait || c.health < 60 || m.policy.rest || m.training?.until >= day) return null;
  const bonus = 10 + Math.floor(m.preferences[5] / 2);
  const experience = m.model[m.policy.job][0];
  const shifts = limit(18 + m.risk * 3 + Math.min(18, experience) + m.preferences[5], 1, 65);
  const prior = m.training?.job === c.job ? m.training.used : null;
  const returns = bonus * (prior == null ? shifts : Math.round((shifts + 3 * prior) / 4));
  const course = w.trains
    .filter((t) => t.dep > day && t.sold.SL < w.rules.capacity.SL)
    .map((t) => ({
      train: t.no,
      dep: t.dep,
      job: c.job,
      bonus,
      cost: t.dist * w.rules.rate_km.SL + w.rules.res_fee.SL,
      returns,
    }))
    .sort((a, b) => a.cost - b.cost || a.dep - b.dep)[0];
  if (!course || course.cost >= returns || cash - course.cost < Math.max(c.reserve, m.target)) return null;
  return course;
}

export function sequence(m, price) {
  const history = m.episodes || [];
  let quality = 0,
    steps = [];
  const decode = ([day, job, store, rest, stall, give]) => ({ job, store, rest, stall, give });
  for (let i = 1; i < history.length; i++) {
    const a = history[i - 1],
      b = history[i];
    if (b[0] !== a[0] + 1) continue;
    const score = (a[8] + 0.75 * b[8]) / (1 + Math.abs(price - a[6]) / 12 + Math.abs(m.family.length - a[7]));
    if (score <= quality) continue;
    quality = score;
    steps = [decode(a), decode(b)];
  }
  return steps;
}
