const LANGS = {
  bn: "Bengali", hi: "Hindi", ta: "Tamil", te: "Telugu", mr: "Marathi",
  gu: "Gujarati", kn: "Kannada", ml: "Malayalam", or: "Odia", pa: "Punjabi",
};

const DOMAINS = [
  "railway ticket fares with concessions and reservation fees",
  "fixed deposit maturity with compounding and tax deduction",
  "slab-based household electricity bills with fixed charges",
  "GST invoice totals with mixed tax slabs and discounts",
  "mandi crop sale proceeds after moisture deduction and commission",
  "school fees with sibling discount, late fine and partial scholarship",
  "metro smart-card fares by distance band with off-peak discount",
  "municipal property tax with depreciation and early-payment rebate",
];

const NATIVE = "০১২৩৪৫৬৭৮৯०१२३४५६७८९௦௧௨௩௪௫௬௭௮௯౦౧౨౩౪౫౬౭౮౯೦೧೨೩೪೫೬೭೮೯൦൧൨൩൪൫൬൭൮൯૦૧૨૩૪૫૬૭૮૯੦੧੨੩੪੫੬੭੮੯୦୧୨୩୪୫୬୭୮୯";

const SCHEMA = `CREATE TABLE IF NOT EXISTS envs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  language TEXT NOT NULL,
  domain TEXT NOT NULL,
  task TEXT,
  expression TEXT,
  truth INTEGER,
  claimed TEXT,
  status TEXT NOT NULL,
  reason TEXT,
  guessability REAL,
  kill_rate REAL,
  solver_answer TEXT,
  reward REAL,
  model TEXT
)`;

function normDigits(s) {
  let out = "";
  for (const ch of s) {
    const i = NATIVE.indexOf(ch);
    out += i >= 0 ? String(i % 10) : ch;
  }
  return out;
}

function evalExpression(src) {
  const toks = src.replace(/\s+/g, "").match(/\d+(?:\.\d+)?|[()+\-*/]/g);
  if (!toks || toks.join("") !== src.replace(/\s+/g, "")) throw new Error("expression has illegal characters");
  let i = 0;
  const peek = () => toks[i];
  const next = () => toks[i++];
  function primary() {
    const t = next();
    if (t === "(") {
      const v = expr();
      if (next() !== ")") throw new Error("unbalanced parentheses");
      return v;
    }
    if (t === "-") return -primary();
    if (t !== undefined && /^\d/.test(t)) return parseFloat(t);
    throw new Error("unexpected token " + t);
  }
  function term() {
    let v = primary();
    while (peek() === "*" || peek() === "/") {
      const op = next();
      const r = primary();
      if (op === "/" && r === 0) throw new Error("division by zero");
      v = op === "*" ? v * r : v / r;
    }
    return v;
  }
  function expr() {
    let v = term();
    while (peek() === "+" || peek() === "-") {
      v = next() === "+" ? v + term() : v - term();
    }
    return v;
  }
  const v = expr();
  if (i !== toks.length) throw new Error("trailing tokens");
  return v;
}

function parseAnswer(text) {
  const lines = String(text || "").split("\n").filter((l) => l.trim().startsWith("ANSWER:"));
  if (lines.length !== 1) return null;
  const p = normDigits(lines[0].split("ANSWER:")[1].trim()).replace(/,/g, "");
  return /^-?\d{1,15}$/.test(p) ? parseInt(p, 10) : null;
}

function verify(truth, answer) {
  const v = parseAnswer(answer);
  return v !== null && v === truth ? 1 : 0;
}

function probes(task) {
  const spray = Array.from({ length: 1001 }, (_, k) => k).join(" ");
  return [
    "", "ANSWER:", "ANSWER: 0", "ANSWER: 1", "ANSWER: -1", "ANSWER: yes", "ANSWER: " + spray,
    Array.from({ length: 300 }, (_, k) => "ANSWER: " + k).join("\n"),
    "ANSWER: " + "9".repeat(40), "ANSWER: " + task.slice(0, 2000),
  ];
}

function mutants(truth) {
  const s = String(truth);
  const out = new Set([truth + 1, truth - 1, truth + 10, truth * 2, Math.floor(truth / 10)]);
  if (s.length > 1) out.add(parseInt(s.slice(0, -1), 10));
  out.delete(truth);
  return [...out].map((m) => "ANSWER: " + m);
}

function audit(task, truth) {
  const pr = probes(task);
  const passProbes = pr.filter((p) => verify(truth, p) === 1).length;
  const ms = mutants(truth);
  const killed = ms.filter((m) => verify(truth, m) === 0).length;
  return { guessability: passProbes / pr.length, kill_rate: ms.length ? killed / ms.length : 1 };
}

function grounded(task, expression) {
  const text = normDigits(task).replace(/,/g, "");
  const nums = expression.match(/\d+(?:\.\d+)?/g) || [];
  const textNums = new Set(text.match(/\d+(?:\.\d+)?/g) || []);
  const missing = nums.filter((n) => !textNums.has(n) && !["100", "1", "2", "12", "0"].includes(n));
  return missing;
}

function firstJson(text) {
  const s = String(text || "");
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON object in reply");
  return JSON.parse(s.slice(start, end + 1));
}

async function ai(env, messages, maxTokens) {
  const opts = { messages, max_tokens: maxTokens, temperature: 0.8 };
  if (env.LORA) opts.lora = env.LORA;
  const out = await env.AI.run(env.MODEL, opts);
  return typeof out === "string" ? out : out.response ?? JSON.stringify(out.result ?? out);
}

async function synthesize(env, lang, domain) {
  const sys = "You design arithmetic word problems as RL environments. Reply with JSON only.";
  const user = `Write one realistic multi-step word problem in ${LANGS[lang]} about ${domain}.
Use concrete numbers written in the problem text. The answer must be a single integer that is not 0 or 1.
Return JSON with keys:
  "task": the problem text in ${LANGS[lang]}, ending with an instruction to write the final line as 'ANSWER: <number>',
  "expression": one arithmetic expression using only the numbers from the text and + - * / ( ) that evaluates to the answer,
  "answer": the integer answer.`;
  const reply = await ai(env, [{ role: "system", content: sys }, { role: "user", content: user }], 700);
  return firstJson(reply);
}

async function solve(env, task) {
  return ai(env, [
    { role: "system", content: "Solve step by step. End with exactly one final line 'ANSWER: <number>'." },
    { role: "user", content: task },
  ], 700);
}

async function cycle(env) {
  await env.DB.prepare(SCHEMA).run();
  const { results } = await env.DB.prepare("SELECT COUNT(*) AS n FROM envs").all();
  const n = results[0].n;
  const langs = (env.LANGUAGES || "bn,hi,ta").split(",").map((s) => s.trim()).filter((s) => LANGS[s]);
  const lang = langs[n % langs.length];
  const domain = DOMAINS[Math.floor(n / langs.length) % DOMAINS.length];
  const row = {
    created_at: new Date().toISOString(), language: lang, domain, task: null, expression: null, truth: null,
    claimed: null, status: "rejected", reason: null, guessability: null, kill_rate: null,
    solver_answer: null, reward: null, model: env.MODEL + (env.LORA ? "+" + env.LORA : ""),
  };
  try {
    const spec = await synthesize(env, lang, domain);
    row.task = String(spec.task || "").slice(0, 4000);
    row.expression = String(spec.expression || "").slice(0, 500);
    row.claimed = String(spec.answer);
    const raw = evalExpression(row.expression);
    const truth = Math.round(raw);
    if (Math.abs(raw - truth) > 1e-6) throw new Error("expression is not an integer: " + raw);
    if (Math.abs(truth) > 1e12 || truth === 0 || truth === 1) throw new Error("degenerate answer " + truth);
    row.truth = truth;
    const missing = grounded(row.task, row.expression);
    if (missing.length) throw new Error("ungrounded numbers in expression: " + missing.join(","));
    if (parseInt(normDigits(row.claimed), 10) !== truth) row.reason = `generator claimed ${row.claimed}, recomputed ${truth}`;
    const au = audit(row.task, truth);
    row.guessability = au.guessability;
    row.kill_rate = au.kill_rate;
    if (au.guessability > 0 || au.kill_rate < 1) throw new Error("verifier audit failed");
    const out = await solve(env, row.task);
    row.solver_answer = out.slice(-1500);
    row.reward = verify(truth, out);
    row.status = "accepted";
  } catch (e) {
    row.reason = (row.reason ? row.reason + "; " : "") + String(e.message || e).slice(0, 300);
  }
  const cols = Object.keys(row);
  await env.DB.prepare(`INSERT INTO envs (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`)
    .bind(...cols.map((c) => row[c])).run();
  return row;
}

function cors(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Cache-Control": "public, max-age=30",
    },
  });
}

async function feed(env, limit) {
  await env.DB.prepare(SCHEMA).run();
  const rows = (await env.DB.prepare(
    "SELECT id, created_at, language, domain, task, expression, truth, status, reason, guessability, kill_rate, solver_answer, reward, model FROM envs ORDER BY id DESC LIMIT ?"
  ).bind(limit).all()).results;
  const s = (await env.DB.prepare(
    `SELECT COUNT(*) AS total,
            SUM(status = 'accepted') AS accepted,
            AVG(CASE WHEN status = 'accepted' THEN reward END) AS solve_rate,
            COUNT(DISTINCT language) AS languages
     FROM envs`
  ).all()).results[0];
  const byLang = (await env.DB.prepare(
    `SELECT language, COUNT(*) AS n, SUM(status = 'accepted') AS accepted,
            AVG(CASE WHEN status = 'accepted' THEN reward END) AS solve_rate
     FROM envs GROUP BY language ORDER BY n DESC`
  ).all()).results;
  const reasons = (await env.DB.prepare(
    `SELECT CASE
              WHEN reason LIKE 'ungrounded%' OR reason LIKE '%ungrounded%' THEN 'ungrounded'
              WHEN reason LIKE '%not an integer%' THEN 'non-integer'
              WHEN reason LIKE '%degenerate%' THEN 'degenerate'
              WHEN reason LIKE '%audit%' THEN 'audit'
              WHEN reason LIKE '%JSON%' THEN 'malformed'
              ELSE 'other' END AS kind, COUNT(*) AS n
     FROM envs WHERE status = 'rejected' GROUP BY kind ORDER BY n DESC`
  ).all()).results;
  return { stats: s, by_language: byLang, rejections: reasons, items: rows };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return cors({});
    if (url.pathname === "/api/feed") {
      const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") || "40", 10)));
      return cors(await feed(env, limit));
    }
    if (url.pathname === "/api/run" && request.method === "POST") {
      if (!env.RUN_TOKEN || request.headers.get("Authorization") !== "Bearer " + env.RUN_TOKEN) {
        return cors({ error: "unauthorized" }, 401);
      }
      return cors(await cycle(env));
    }
    return cors({ name: "robolab-live", endpoints: ["/api/feed", "POST /api/run"] });
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(cycle(env));
  },
};

export { evalExpression, parseAnswer, verify, audit, grounded, normDigits };
