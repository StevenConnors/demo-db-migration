// Overdue invoice dunning scanner.
// Excludes negative credit notes (amount_dollars <= 0) and invoices already settled.

import { fileURLToPath } from "node:url";
import { createPool } from "../lib/db.mjs";
import { formatUsd } from "../lib/money.mjs";

export async function findOverdueInvoices(pool, asOfDate = "2026-12-13") {
  const { rows } = await pool.query(
    `SELECT
       i.id,
       i.customer_name,
       i.amount_dollars::text AS amount_dollars,
       i.due_date::text AS due_date,
       c.billing_email,
       c.tier
     FROM invoices i
     LEFT JOIN customers c ON c.id = i.account_id
     WHERE i.amount_dollars > 0
       AND i.due_date IS NOT NULL
       AND i.due_date < $1::date
       AND NOT EXISTS (
         SELECT 1
         FROM payment_attempts p
         WHERE p.invoice_id = i.id AND p.state = 'settled'
       )
     ORDER BY i.due_date ASC, i.id ASC`,
    [asOfDate],
  );

  return rows.map((row) => ({
    ...row,
    formatted_amount: formatUsd(row.amount_dollars),
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pool = createPool();
  try {
    const overdue = await findOverdueInvoices(pool);
    console.log(JSON.stringify({ overdueCount: overdue.length, invoices: overdue }, null, 2));
  } finally {
    await pool.end();
  }
}
