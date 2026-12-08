import postgres from "postgres";
import { serverEnv } from "@/lib/env";

// サーバーからデータベースへの接続（pooler の Transaction モードでも動くように、名前付きの準備文を使わない）
export type Sql = postgres.Sql;
export type Tx = postgres.TransactionSql;

let sql: Sql | undefined;

export function db(): Sql {
  sql ??= postgres(serverEnv().DATABASE_URL, { prepare: false, max: 5, idle_timeout: 20 });
  return sql;
}
