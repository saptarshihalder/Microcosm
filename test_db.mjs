import {DatabaseSync} from "node:sqlite";

export function fixture(infer = async () => ({response: "ANSWER: 1"}), path = ":memory:") {
  const db = new DatabaseSync(path);
  const DB = {
    prepare(sql) {
      const native = db.prepare(sql);
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        run() { return {meta: native.run(...args)}; },
        first() { return native.get(...args) ?? null; },
        all() { return {results: native.all(...args)}; }
      };
    },
    batch(statements) {
      db.exec("BEGIN");
      try {
        const results = statements.map(st => st.run());
        db.exec("COMMIT");
        return results;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    }
  };
  return {db, DB, MODEL: "test/checkpoint", SEED: "2026", AI: {run: infer}};
}
