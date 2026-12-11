import {createWorld, stepDay, renderCase, DATA} from "./kernel.js";

// The frozen pack keeps its original native-script names so version refund-1 never changes.
const frozenName = c => DATA.names[c.lang][c.name_idx];

const scenarios = [
  ["49 hours", 4100001, 49, 3760],
  ["48 hours", 4100001, 48, 3000],
  ["47 hours", 4100001, 47, 3000],
  ["12 hours", 4100001, 12, 2000],
  ["4 hours", 4100001, 4, 0],
  ["Minimum charge", 4100017, 48, 600],
  ["Concession", 4100015, 47, 720],
  ["Missing ticket", 4100001, 47, "NONE"]
];

export function refundPack() {
  const seed = 18651;
  const town = createWorld(seed);
  for (let day = 0; day < 5; day++) stepDay(town);
  const cases = [];
  for (const [index, [label, pnr, hours, expected]] of scenarios.entries()) {
    const booking = town.bookings.find(b => b.pnr === pnr);
    const missing = expected === "NONE";
    const spec = {
      kind: missing ? "canary_refund" : "refund", record: "PNR " + pnr,
      native: index % 2 === 0, rules: town.rules, citizen: booking.i,
      p: {...booking, ownerName: frozenName(town.citizens[booking.i]), hours, asked: missing ? 4900001 : pnr}
    };
    for (const lang of DATA.langs) {
      const {document, question, truth, steps} = renderCase(spec, lang);
      if (truth !== expected) throw Error("Reference changed for " + label);
      cases.push({id: "R" + (index+1) + "-" + lang, scenario: label, lang, document, question, expected, steps});
    }
  }
  return {version: "refund-1", seed, language_count: DATA.langs.length, scenario_count: scenarios.length, cases};
}

