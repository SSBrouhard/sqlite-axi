import { checkFlags, parseFlags } from "../args.js";
import { AxiError } from "axi-sdk-js";
import { columns, openDb, rowCountOrReason, tableNames } from "../db.js";
import { resolveDb } from "../resolve.js";

export function tablesCommand(args: string[]): Record<string, unknown> {
  const parsed = parseFlags(args);
  checkFlags(parsed, ["db"]);
  const { positionals, flags } = parsed;
  const { dbPath, rest } = resolveDb(positionals, flags);
  if (rest.length > 0) {
    throw new AxiError("tables does not accept table arguments", "VALIDATION_ERROR", [
      "Run `sqlite-axi tables [db]`",
      "Run `sqlite-axi schema <table-or-view>` for one table or view",
    ]);
  }
  const db = openDb(dbPath);
  try {
    const names = tableNames(db);
    if (names.length === 0) {
      return { database: dbPath, tables: "0 tables in this database" };
    }
    const tables = names.map((name) => {
      const rows = rowCountOrReason(db, name);
      const readable = typeof rows === "number";
      return { table: name, rows, columns: readable ? columns(db, name).length : "unavailable" };
    });
    return {
      database: dbPath,
      count: `${tables.length} tables`,
      tables,
      help: ["Run `sqlite-axi schema <table-or-view>` for details"],
    };
  } finally {
    db.close();
  }
}
