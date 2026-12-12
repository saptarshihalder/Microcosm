import { viewport, atmosphere } from "./view.js";
import { valley } from "./valley.js";
import { people } from "./people.js";
import { homes, offices, sites } from "./walk.js";

const $ = (id) => document.getElementById(id);
const paths = {
  home: "M3 11 12 3l9 8M5 10v10h14V10M10 20v-5a2 2 0 1 1 4 0v5",
  market: "M3 10 5 4h14l2 6c0 4-5 4-6 1-1 3-5 3-6 0-1 3-6 3-6-1ZM5 14v6h14v-6M9 5l-1 5m7-5 1 5",
  ai: "M12 4v3m-1-4h2M6 7h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3ZM8 12v2m8-2v2m-6 2q2 2 4 0M1 12v3m22-3v3",
  rail: "M6 17V6q0-3 3-3h6q3 0 3 3v11zm0-6h12M9 17l-4 4m10-4 4 4M8 20h8M9 14h.1m5.9 0h.1",
  all: "M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3zm6-3v15m8-12v15",
  replay: "M4 10a8.5 8.5 0 1 1 2 8M4 5v5h5m2-.5v6l4-3Z",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  rotate: "M18 9c5 1 6 8-5 8-13 0-14-9-2-9M8 4l4 4-4 4",
  reset: "M3 10V4h6m6 0h6v6M3 14v6h6m6 0h6v-6M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  pause: "M7 5h3v14H7zm7 0h3v14h-3z",
  play: "M7 4v16l12-8Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  moon: "M19 15A9 9 0 0 1 9 4a9 9 0 1 0 10 11Z",
  rain: "M5 14a4 4 0 0 1 0-8 6 6 0 0 1 11 1 4 4 0 0 1 2 8H6m1 3-1 2m6-2-1 2m6-2-1 2",
  close: "M6 6l12 12M6 18 18 6",
};
const icon = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const money = (n) => "₹" + Number(n).toLocaleString("en-IN");
const embedded = parent !== window;
const leave = (home) => {
  if (embedded) parent.postMessage(home == null ? { map: true } : { home }, location.origin);
  else location.href = home == null ? "/#town" : "/?home=" + (home + 1) + "#people";
};
$("exit").hidden = embedded;
$("map").onclick = $("exit").onclick = () => leave();
$("retry").onclick = () => location.reload();
function openMind() {
  if (embedded) parent.postMessage({ mind: true }, location.origin);
  else location.href = "/#brain";
}
$("mind").onclick = openMind;
const caseNames = {
  balance: "Bank balance",
  bill: "Electricity bill",
  water: "Water bill",
  refund: "Rail refund",
  canary_refund: "Missing ticket",
};
function modelName(id) {
  return (
    id?.replace(/^@cf\/meta\/llama-([\d.]+)-(\d+)b-instruct(?:-fp8(?:-fast)?)?$/, "Llama $1 $2B") || "Model unavailable"
  );
}
function deskSummary(data) {
  const latest = data.items?.[0],
    scores = data.live?.byModel?.[data.model];
  const record = scores?.graded
    ? scores.correct + " of " + scores.graded + " regular cases correct."
    : "No regular cases graded yet.";
  const verdict = latest?.reward == null ? "No reply" : latest.reward ? "Correct" : "Incorrect";
  const other = latest?.model && latest.model !== data.model ? " · " + modelName(latest.model) : "";
  const last = latest ? (caseNames[latest.kind] || "Case") + " · " + verdict + other : "Waiting for the first case.";
  return record + "\nLatest · " + last;
}
const nav = [...document.querySelectorAll("nav button")];
for (const b of document.querySelectorAll("#hud button:not(#inspect)")) {
  b.insertAdjacentHTML(
    "afterbegin",
    icon(b.dataset.key || { exit: "close", dismiss: "close", light: "moon" }[b.id] || b.id),
  );
}
function pressed(key) {
  for (const b of nav) b.setAttribute("aria-pressed", String((b.dataset.key || b.id) === key));
}
function fallback(message) {
  $("hud").hidden = $("loading").hidden = true;
  $("help").textContent = message;
  $("fallback").hidden = false;
}
async function load() {
  const res = await fetch("/api/feed?lite=1");
  if (!res.ok) throw Error("Feed failed");
  const data = await res.json();
  if (!Array.isArray(data.town?.people) || data.town.people.length !== homes.length) throw Error("Missing households");
  return data;
}
async function open() {
  let tag = null,
    follow = null,
    night = false,
    wet = false,
    paused = false,
    time = 0,
    stopped = false;
  let data,
    refresh = true;
  try {
    data = await load();
  } catch {
    return fallback("The town feed is unavailable. Try again or check the map.");
  }
  $("mind").hidden = false;
  $("deskInfo").textContent = "AI desk · " + modelName(data.model) + "\n" + deskSummary(data);
  $("deskInfo").hidden = false;
  if (
    !window.WebGL2RenderingContext ||
    !$("world").getContext("webgl2", { antialias: true, powerPreference: "high-performance", alpha: false })
  ) {
    return fallback("The 3D village needs WebGL 2. You can still explore the town in 2D.");
  }
  const view = viewport($("world"), select, release);
  const animate = valley(view.scene),
    crowd = people(view.scene),
    weather = atmosphere(view.scene);
  paused = view.reduced;
  function describe() {
    const t = data.town,
      c = t.current;
    const ai = tag === sites.ai;
    $("inspect").hidden = !ai && !Number.isInteger(tag.i);
    $("inspect").textContent = ai ? "Inside the AI" : "Open household";
    $("name").title = ai ? data.model || "" : "";
    let title = tag.title,
      label = "Day " + t.day,
      detail = "";
    if (tag.kind === "home" || tag.kind === "person") {
      const p = t.people[tag.i];
      title = p.name;
      label = "Home " + (p.i + 1) + " · " + p.district;
      detail = p.job + " · " + p.activity + ". Balance " + money(p.balance) + ". Health " + p.health + "/100.";
      $("inspect").onclick = () => leave(tag.i);
    } else if (ai) {
      label = "AI desk · Day " + t.day;
      title = modelName(data.model);
      detail = deskSummary(data);
      $("inspect").onclick = openMind;
    } else if (tag.kind === "train" || tag.key === "rail") {
      title = "Railway station";
      detail = t.trains
        .map(
          (r) =>
            "Train " +
            r.no +
            " · " +
            (r.sl + r.ac3) +
            "/" +
            (t.rules.capacity.SL + t.rules.capacity["3A"]) +
            " seats sold · day " +
            r.dep,
        )
        .join("\n");
    } else if (tag.key === "market")
      detail = c.stock + " portions in stock at " + money(c.price) + " each. " + c.sales + " sold today.";
    else if (tag.key === "bank") detail = t.citizens + " household accounts hold " + money(c.cash) + ".";
    else if (tag.key === "hall")
      detail =
        c.served +
        " cases served. " +
        c.waiting +
        " waiting for review. " +
        (t.conserved ? "All accounts balanced." : "Check the ledger.");
    else if (tag.key === "power") detail = c.energy + " kWh used. " + c.open + " open electricity bills.";
    else if (tag.key === "water")
      detail = c.day < 60 ? "Water bills begin on day 60." : "The water board sends bills to the service desk.";
    $("kind").textContent = label;
    $("name").textContent = title;
    $("detail").textContent = detail;
    $("card").hidden = false;
  }
  function select(hit, instant = false) {
    release();
    tag = hit;
    $("card").hidden = !hit;
    if (!hit) return;
    describe();
    if (hit === sites.ai) {
      pressed("ai");
      view.focus("ai", instant);
    }
    if (hit.kind === "person") {
      follow = hit.i;
      pressed("");
    }
  }
  function release() {
    follow = null;
    if (crowd.active) {
      crowd.cancel();
      refresh = true;
      pressed("");
    }
    $("destination").hidden = true;
  }
  function setLight() {
    $("sky").innerHTML = icon(wet ? "rain" : night ? "moon" : "sun");
    $("light").innerHTML = icon(night ? "sun" : "moon");
    $("light").title = night ? "Daylight" : "Evening light";
    $("light").setAttribute("aria-label", $("light").title);
    view.sky(night, wet);
    refresh = true;
  }
  function setPause(value) {
    paused = value;
    $("pause").innerHTML = icon(paused ? "play" : "pause");
    $("pause").title = paused ? "Resume animation" : "Pause animation";
    $("pause").setAttribute("aria-label", $("pause").title);
  }
  function update(next) {
    const t = next.town;
    if (t.day !== data.town.day) release();
    data = next;
    wet = ["Storm", "Rain"].includes(t.current.weather);
    $("date").textContent = "Day " + t.day;
    $("weather").textContent = t.current.weather;
    $("replay").disabled = !Number.isInteger(next.items?.[0]?.citizen) || !offices[next.items[0].kind];
    crowd.update(t);
    if (tag) describe();
    setLight();
  }
  update(data);
  setPause(paused);
  $("pause").onclick = () => setPause(!paused);
  $("light").onclick = () => {
    night = !night;
    setLight();
  };
  $("plus").onclick = () => view.zoom(0.784);
  $("minus").onclick = () => view.zoom(1.276);
  $("rotate").onclick = () => view.rotate(Math.PI / 4);
  const go = (key) => {
    if (key === "ai") return select(sites.ai);
    select(null);
    pressed(key);
    view.focus(key);
  };
  $("reset").onclick = () => go("home");
  $("dismiss").onclick = () => select(null);
  for (const b of nav) if (b.dataset.key) b.onclick = () => go(b.dataset.key);
  $("replay").onclick = () => {
    select(null);
    const item = data.items[0];
    if (!crowd.replay(item)) return;
    setPause(false);
    pressed("replay");
    follow = item.citizen;
    tag = { kind: "person", i: follow };
    describe();
    $("destination").textContent = "Starting replay";
    $("destination").hidden = false;
  };
  if (location.hash === "#ai") select(sites.ai, true);
  else pressed("home");
  let last = 0;
  function frame(now) {
    if (stopped) return;
    const dt = Math.min(0.09, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (!paused) time += dt;
    if (!paused || refresh) {
      crowd.tick(time, paused ? 0 : dt);
      animate(time, data.town, data.items?.[0]);
      weather(time, wet, night);
      refresh = false;
    }
    if (follow != null) view.follow(crowd.actors[follow].pin.position);
    if (crowd.active) {
      const { item, site, stage } = crowd.active;
      const result = item.reward == null ? "No reply" : item.reward ? "Correct" : "Incorrect";
      const label = stage.startsWith("At") ? stage + " · " + result : stage + " · " + site.title;
      if ($("destination").textContent !== label) $("destination").textContent = label;
    } else if (!$("destination").hidden) {
      release();
      pressed("");
    }
    view.draw(dt, paused);
    requestAnimationFrame(frame);
  }
  $("world").addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    stopped = true;
    fallback("The graphics context closed. Reload the village to reconnect.");
  });
  setInterval(async () => {
    if (document.hidden || stopped) return;
    try {
      update(await load());
    } catch {
      $("weather").textContent = "Offline";
    }
  }, 60000);
  frame(performance.now());
  $("loading").hidden = true;
  $("hud").hidden = false;
}
open().catch((e) => {
  console.error(e);
  fallback("The village could not start. Try again or open the map.");
});
