import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { queryCommand } from "../src/commands/query.js";
import { sampleCommand } from "../src/commands/sample.js";

let dir: string;
let db: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sqlite-axi-misleading-"));
  db = join(dir, "app.db");
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

function seed(sql: string, setup?: (handle: Database.Database) => void): void {
  const handle = new Database(db);
  setup?.(handle);
  handle.exec(sql);
  handle.close();
}

describe("cell values", () => {
  it("prints integers beyond 2^53 exactly", () => {
    seed("create table t(id integer); insert into t values (1234567890123456789), (-9007199254740993), (9007199254740991), (7)");
    const exact = [{ id: "1234567890123456789" }, { id: "-9007199254740993" }, { id: 9007199254740991 }, { id: 7 }];
    expect(queryCommand([db, "select id from t"]).result).toEqual(exact);
    expect(sampleCommand([db, "t"]).rows).toEqual(exact);
  });

  it("does not print infinity as null", () => {
    seed("create table t(x)");
    expect(queryCommand([db, "select 9e999 as hi, -9e999 as lo"]).result).toEqual([{ hi: "Infinity", lo: "-Infinity" }]);
  });

  it("keeps a column named __proto__", () => {
    seed("create table t(x)");
    const out = queryCommand([db, "select 1 as __proto__, 2 as ok"]);
    expect(out.columns).toEqual([{ index: 0, name: "__proto__" }, { index: 1, name: "ok" }]);
    expect(out.result).toEqual([{ c0: 1, c1: 2 }]);
  });
});
