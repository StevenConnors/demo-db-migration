import pg from "pg";

export const DEFAULT_DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://release:release@127.0.0.1:54329/billing";

export function createPool(connectionString = DEFAULT_DATABASE_URL, options = {}) {
  return new pg.Pool({
    connectionString,
    max: options.max ?? 4,
    statement_timeout: options.statementTimeoutMs ?? 5000,
    idleTimeoutMillis: 10000,
  });
}

export async function checkConnection(pool) {
  const { rows } = await pool.query("SELECT current_database() AS db, now() AS server_time");
  return rows[0];
}
