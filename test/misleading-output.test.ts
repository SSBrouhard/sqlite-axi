import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { queryCommand } from "../src/commands/query.js";
import { sampleCommand } from "../src/commands/sample.js";
import { schemaCommand } from "../src/commands/schema.js";
import { tablesCommand } from "../src/commands/tables.js";
import { homeCommand } from "../src/home.js";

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

describe("tables and columns", () => {
  it("lists tables whose name only resembles the reserved sqlite_ prefix", () => {
    seed("create table sqlite3_data(x); create table SQLiteUsers(x); create table t(id integer primary key autoincrement)");
    const names = (tablesCommand([db]).tables as { table: string }[]).map((t) => t.table);
    expect(names).toEqual(["SQLiteUsers", "sqlite3_data", "t"]);
  });

  it("shows generated columns, which select * returns", () => {
    seed("create table t(name text, loud text generated always as (upper(name)) stored, twice as (name || name))");
    const names = (schemaCommand([db, "t"]).columns as { name: string }[]).map((c) => c.name);
    expect(names).toEqual(["name", "loud", "twice"]);
    expect(tablesCommand([db]).tables).toEqual([{ table: "t", rows: 0, columns: 3 }]);
  });

  it("finds a table whatever case the caller types, as SQLite does", () => {
    seed("create table users(id); insert into users values (1)");
    expect(schemaCommand([db, "Users"]).rows).toBe(1);
    expect(sampleCommand([db, "USERS"]).count).toBe("1 of 1 rows");
  });

  it("still lists the other tables when one needs an extension that is not loaded", () => {
    seed("create table a(x); insert into a values (1), (2); create virtual table vectors using vec0", (handle) => {
      handle.table("vec0", () => ({ columns: ["x"], *rows() {} }));
    });
    expect(tablesCommand([db]).tables).toEqual([
      { table: "a", rows: 2, columns: 1 },
      { table: "vectors", rows: "unavailable: no such module: vec0", columns: "unavailable" },
    ]);
    const home = homeCommand([], undefined, dir);
    expect(home.tables).toBe("2 (2 rows total, 1 table unavailable)");
    expect(home.largest).toEqual([{ table: "a", rows: 2 }]);
  });
});
