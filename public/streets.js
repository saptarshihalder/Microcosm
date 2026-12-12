export const offices = { refund: "rail", canary_refund: "rail", balance: "bank", bill: "power", water: "water" };
export const districts = ["North fields", "West bank", "Mill quarter", "Station road"];
const rows = [3.6, 19.5, -18, -29];
const plots = [];
for (const [d, z] of rows.entries()) {
  for (const x of [-1, 12, -15, 32, -24, 22]) {
    const station = z === -29 && x === -1;
    plots.push({ x: station ? 32 : x, z: station ? -7 : z, district: districts[d] });
  }
}
for (const [d, z] of rows.entries()) plots.push({ x: -34, z, district: districts[d] });
export const homes = plots.map((lot, i) => ({ ...lot, slot: i, kind: "home", i, title: "Home " + (i + 1) }));

export function addresses(people) {
  const free = new Set(homes.map((h) => h.slot)),
    slots = [];
  const allocate = (p, slot) => {
    slots[p.i] = slot;
    free.delete(slot);
  };
  for (const p of people) if (homes[p.i]?.district === p.district || !p.district) allocate(p, p.i);
  const moved = people
    .filter((p) => slots[p.i] == null)
    .sort((a, b) => (a.moved || a.mind?.moved || 0) - (b.moved || b.mind?.moved || 0) || a.i - b.i);
  for (const p of moved) {
    const slot = [...free].find((k) => homes[k].district === p.district);
    if (slot != null) allocate(p, slot);
  }
  for (const p of moved) {
    if (slots[p.i] != null) continue;
    const score = (k) => (p.i === k ? 200 : 0) + Math.abs(homes[k].z - rows[districts.indexOf(p.district)]);
    allocate(p, [...free].sort((a, b) => score(a) - score(b))[0]);
  }
  return slots;
}

export const hour = 3600;
export function clock(updated, now) {
  const age = (now - Date.parse(updated)) / 1000;
  if (!Number.isFinite(age)) return { seconds: 0, status: "Awaiting first day" };
  return {
    seconds: Math.min(hour, Math.max(0, age)),
    status: age > 85 * 60 ? "Update overdue" : age >= hour ? "Awaiting next day" : "",
  };
}
export function trainRun(departures, seconds) {
  if (!departures.length) return { x: 5 };
  const interval = hour / (departures.length + 1);
  for (const [i, train] of departures.entries()) {
    const elapsed = seconds - (i + 1) * interval;
    if (elapsed < 0) return { x: i === 0 ? 5 : Math.min(5, -43 + 3 * (elapsed + 28)), train };
    if (elapsed <= 18) return { x: 5 + 0.16 * elapsed ** 2, train };
  }
  return { x: 57 };
}
