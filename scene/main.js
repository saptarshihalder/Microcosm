import { viewport, atmosphere } from "./view.js";
import { valley } from "./valley.js";
import { people } from "./people.js";
import { offices, sites } from "./walk.js";
import { clock, hour } from "../public/streets.js";
import { layout } from "./day.js";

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
  const checked = latest?.issued;
  const final = checked?.changed
    ? " · Desk " +
      (checked.parsed == null ? "held for review" : checked.parsed === "NONE" ? "no ticket" : money(checked.parsed))
    : "";
  return record + "\nLatest · " + last + final;
}
const nav = [...document.querySelectorAll("nav button")];
for (const b of document.querySelectorAll("header button,#controls button,nav button,#exit,#dismiss")) {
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
async function get(url) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 12000);
  try {
    const start = performance.now();
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) throw Error("Request failed");
    const server = Number(res.headers.get("X-Town-Time"));
    const offset = (server || Date.now()) - (server ? (start + performance.now()) / 2 : performance.now());
    return { data: await res.json(), offset };
  } finally {
    clearTimeout(timer);
  }
}
async function load() {
  const { data, offset } = await get("/api/feed?lite=1");
  const t = data.town;
  if (!Array.isArray(t?.people) || !t.people.length || t.people.some((p, i) => p.i !== i))
    throw Error("Missing households");
  for (const p of t.people) p.family ??= [];
  return { ...data, offset };
}
function formatTime(seconds) {
  const mins = 6 * 60 + Math.floor((seconds * 16 * 60) / hour);
  return [Math.floor(mins / 60), mins % 60].map((n) => String(n).padStart(2, "0")).join(":");
}
async function open() {
  let tag = null,
    follow = null,
    night = false,
    wet = false,
    paused = false,
    offline = false;
  let data,
    refresh = true,
    seconds = 0,
    animation = 0,
    replayTime = 0,
    manual = false,
    selected = null,
    speed = 1;
  try {
    data = await load();
  } catch {
    return fallback("The town feed is unavailable. Try again or check the map.");
  }
  const query = new URLSearchParams(location.search);
  function switchToCanvas() {
    query.set("renderer", "canvas");
    location.replace(location.pathname + "?" + query + location.hash);
  }
  let view;
  try {
    view = viewport($("world"), select, release);
  } catch (e) {
    if (query.get("renderer") === "canvas") throw e;
    return switchToCanvas();
  }
  const village = valley(view.scene),
    crowd = people(view.scene);
  paused = view.reduced;
  const live = () => clock(data.town.updated, performance.now() + data.offset);
  function watch(label, action) {
    $("watch").hidden = false;
    $("watch").textContent = label;
    $("watch").onclick = action;
  }
  let residentIndex = null,
    stage = "",
    reason = "",
    nextOuting = null;
  function describe() {
    residentIndex = null;
    const t = data.town,
      c = t.current;
    const ai = tag === sites.ai;
    $("watch").hidden = true;
    $("inspect").hidden = !ai && !Number.isInteger(tag.i);
    $("inspect").textContent = ai ? "Inside the AI" : "Open household";
    $("name").title = ai ? data.model || "" : "";
    let title = tag.title,
      label = "Day " + t.day,
      detail = "";
    if (Number.isInteger(tag.i)) {
      const p = t.people[tag.i];
      title = p.name;
      label = "Home " + (p.i + 1) + " · " + p.district;
      if (!crowd.active && tag.kind !== "stall") {
        residentIndex = tag.kind === "child" ? crowd.actors.findIndex((a) => a.tag === tag) : p.i;
        const actor = crowd.actors[residentIndex];
        stage = actor?.stage ?? p.activity;
        reason = actor?.reason;
        nextOuting = actor?.next;

        detail = p.job + " · " + stage + ". Balance " + money(p.balance) + ". Health " + p.health + "/100.";
        if (tag.kind !== "child" || p.family[tag.j].acct)
          watch("Follow resident", () => {
            follow = residentIndex;
            pressed("");
            if (manual && seconds === hour) sync();
            else setPause(false);
          });
      }
      if (crowd.active) {
        const { item } = crowd.active;
        label = "Replay · Day " + item.day + " · Home " + (p.i + 1);
        detail = caseNames[item.kind] + " · " + modelName(item.model || data.model);
      } else if (tag.kind === "child") {
        const child = p.family[tag.j];
        title = child.acct ? "Resident " + child.acct + " · " + child.job : "Family of " + p.name;
        detail =
          stage +
          " · " +
          (child.acct
            ? child.goal + " · Savings " + money(child.balance) + " · Health " + child.health + "/100."
            : "Born on day " + child.born + " · Health " + child.health + "/100.");
      } else if (tag.kind === "stall") {
        const shop = p.stall;
        title = shop.product[0].toUpperCase() + shop.product.slice(1);
        detail = p.name + " · " + money(shop.price) + " each. " + shop.sales + " sales to date.";
      }
      if (residentIndex != null) {
        if (reason) detail += "\n" + reason + ".";
        if (nextOuting) detail += "\n" + formatTime(nextOuting.start) + " · " + nextOuting.parts[0].stage;
      }
      $("inspect").onclick = () => leave(tag.i);
    } else if (ai) {
      label = "AI desk · Day " + t.day;
      title = modelName(data.model);
      detail = deskSummary(data);
      $("inspect").onclick = openMind;
      if (data.items[0]?.citizen != null) watch("Watch case", () => startReplay(data.items[0]));
    } else if (tag.kind === "train" || tag.key === "rail") {
      title = "Railway station";
      detail = [
        ...t.departures.map((r) => "Train " + r.no + " · " + r.seats + " departed today"),
        ...t.trains.map(
          (r) =>
            "Train " +
            r.no +
            " · " +
            (r.sl + r.ac3) +
            "/" +
            (t.rules.capacity.SL + t.rules.capacity["3A"]) +
            " seats sold · day " +
            r.dep,
        ),
      ].join("\n");
      if (t.departures.length) watch("Watch departure", () => seek(hour / (t.departures.length + 1) - 2, false));
    } else if (tag.key === "market")
      detail =
        t.current.stalls +
        " stalls · " +
        c.stock +
        " portions in stock at " +
        money(c.price) +
        " each. " +
        c.sales +
        " sold today.";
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
    if (hit.kind === "person" || hit.kind === "child") {
      follow = crowd.actors.findIndex((a) => a.tag === hit);
      if (follow < 0) follow = hit.i;
      pressed("");
    }
  }
  function release() {
    follow = null;
    if (crowd.active) {
      crowd.cancel();
      refresh = true;
      pressed("");
      tag = null;
      $("card").hidden = true;
      $("timeline").hidden = false;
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
    if (t.day !== data.town.day || next.epoch !== data.epoch) {
      select(null);
      selected = null;
      manual = false;
      speed = 1;
      $("speed").textContent = "1×";
    }
    data = next;
    wet = ["Storm", "Rain"].includes(t.current.weather);
    $("date").textContent = "Day " + t.day;
    $("weather").textContent = t.current.weather + " · " + t.current.population + " people";
    const item = selected || next.items?.[0];
    $("replay").disabled = !Number.isInteger(item?.citizen) || !Object.hasOwn(offices, item.kind);
    const plan = layout(t);
    village.rebuild(plan);
    crowd.update(t, next.items, plan);
    if (!manual) seconds = live().seconds;
    if (tag) describe();
    setLight();
  }
  function seek(value, pause) {
    if (crowd.active) release();
    manual = true;
    seconds = value;
    refresh = true;
    setPause(pause);
  }
  function sync() {
    if (crowd.active) release();
    manual = false;
    speed = 1;
    $("speed").textContent = "1×";
    seconds = live().seconds;
    refresh = true;
    setPause(false);
  }
  $("speed").onclick = () => {
    speed = speed === 1 ? 8 : speed === 8 ? 24 : 1;
    $("speed").textContent = speed + "×";
    seek(seconds >= hour ? 0 : seconds, false);
  };
  $("sync").onclick = sync;
  $("seek").oninput = () => seek(Number($("seek").value), true);
  $("pause").onclick = () => setPause(!paused);
  $("light").onclick = () => {
    night = !night;
    setLight();
  };
  $("plus").onclick = () => view.zoom(0.784);
  $("minus").onclick = () => view.zoom(1.276);
  $("rotate").onclick = () => view.rotate(Math.PI / 4);
  function go(key) {
    if (key === "ai") return select(sites.ai);
    select(null);
    pressed(key);
    view.focus(key);
    if (key === "rail" && data.town.departures.length) select(sites.rail);
  }
  $("reset").onclick = () => go("home");
  $("dismiss").onclick = () => select(null);
  for (const b of nav) if (b.dataset.key) b.onclick = () => go(b.dataset.key);
  function startReplay(item) {
    select(null);
    if (!crowd.replay(item)) return;
    replayTime = 0;
    refresh = true;
    setPause(false);
    pressed("replay");
    follow = item.citizen;
    tag = { kind: "person", i: follow };
    describe();
    $("timeline").hidden = true;
    $("destination").textContent = "Starting replay";
    $("destination").hidden = false;
  }
  $("replay").onclick = () => startReplay(selected || data.items[0]);
  if (query.has("case")) {
    const id = Number(query.get("case"));
    try {
      if (!Number.isSafeInteger(id) || id < 1) throw Error();
      selected = data.items.find((item) => item.id === id) || (await get("/api/case?id=" + id)).data;
      if (selected.id !== id || !data.town.people[selected.citizen] || !Object.hasOwn(offices, selected.kind))
        throw Error();
    } catch {
      return fallback("This case is unavailable. Return to the map to select another decision.");
    }
  }
  update(data);
  const weather = atmosphere(view.scene);
  setPause(paused);
  if (selected) startReplay(selected);
  else if (location.hash === "#ai") select(sites.ai, true);
  else pressed("home");
  let last = 0,
    lastLabel = "",
    walking = -1,
    lastState = "";
  function frame(now) {
    const elapsed = last ? Math.max(0, (now - last) / 1000) : 0;
    last = now;
    const dt = Math.min(0.1, elapsed);
    const current = live();
    const state = offline ? "Offline" : current.status;
    if (state !== lastState || refresh) {
      $("status").hidden = !state;
      $("status").textContent = state + " · Day " + data.town.day;
      lastState = state;
    }
    const stopped = paused || (!!state && !crowd.active && !manual);
    if (!stopped) {
      if (crowd.active) {
        replayTime += elapsed;
        if (replayTime >= crowd.active.duration) release();
      } else if (manual) {
        seconds = Math.min(hour, seconds + elapsed * speed);
        if (seconds === hour) setPause(true);
      } else seconds = current.seconds;
      animation = crowd.active ? replayTime : seconds;
    }
    if (refresh && !crowd.active) animation = seconds;
    const label = formatTime(seconds),
      mode = manual ? "Jump to live" : paused ? "Paused" : state ? "Held" : "Live";
    if (label + mode !== lastLabel) {
      $("clock").textContent = label;
      $("sync").textContent = mode;
      $("sync").dataset.active = String(!manual && !paused && !state);
      lastLabel = label + mode;
    }
    if (!crowd.active && Number($("seek").value) !== Math.round(seconds)) $("seek").value = Math.round(seconds);
    if (!stopped || refresh) {
      const visit = crowd.tick(seconds, animation, refresh ? 0 : dt, replayTime);
      if (!crowd.active && crowd.walking !== walking) {
        walking = crowd.walking;
        const activity = walking + " " + (walking === 1 ? "resident" : "residents") + " walking";
        $("clock").title = "Estimated time in the reconstructed day · " + activity;
        $("clock").setAttribute("aria-description", activity);
      }
      if (tag && residentIndex != null) {
        const actor = crowd.actors[residentIndex];
        if (stage !== actor?.stage || reason !== actor?.reason || nextOuting !== actor?.next) describe();
      }
      village.tick(animation, data.town, seconds, visit);
      weather(animation, wet, night);
    }
    if (follow != null)
      view.follow(crowd.actors[follow].pin.position, crowd.actors[follow].stage?.startsWith("At the AI desk"));
    if (crowd.active) {
      if ($("destination").textContent !== crowd.active.stage) $("destination").textContent = crowd.active.stage;
    }
    view.draw(dt, stopped, animation, refresh);
    refresh = false;
    requestAnimationFrame(frame);
  }
  $("world").addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    switchToCanvas();
  });
  let checking = false;
  async function check() {
    if (document.hidden || checking) return;
    checking = true;
    try {
      const next = await load();
      if (next.town.updated !== data.town.updated || next.epoch !== data.epoch) {
        if (!crowd.active) update(next);
      } else data.offset = next.offset;
      offline = false;
    } catch {
      offline = true;
    } finally {
      checking = false;
    }
  }
  setInterval(check, 60000);
  document.addEventListener("visibilitychange", () => {
    last = 0;
    check();
  });
  frame(performance.now());
  $("loading").hidden = true;
  $("hud").hidden = false;
}
open().catch((e) => {
  console.error(e);
  fallback("The village could not start. Try again or open the map.");
});
