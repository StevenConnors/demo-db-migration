// Scheduled ERP / NetSuite ledger export worker.
// Streams signed dollar amounts (including credit memos and large enterprise invoices)
// alongside immutable ledger_audit_events.

import { fileURLToPath } from "node:url";
import { createPool } from "../lib/db.mjs";

export async function exportLedgerBatch(pool) {
  const { rows } = await pool.query(
    `SELECT
       i.id AS invoice_id,
       i.customer_name,
       i.account_id,
       i.billing_cycle,
       i.amount_dollars::text AS amount_dollars,
       i.tax_exempt,
       (i.amount_dollars < 0) AS is_credit_note,
       COUNT(e.id)::integer AS audit_events
     FROM invoices i
     LEFT JOIN ledger_audit_events e ON e.invoice_id = i.id
     GROUP BY i.id, i.customer_name, i.account_id, i.billing_cycle, i.amount_dollars, i.tax_exempt
     ORDER BY i.id`,
  );

  return {
    currency: "USD",
    rowCount: rows.length,
    rows,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pool = createPool();
  try {
    const batch = await exportLedgerBatch(pool);
    console.log(JSON.stringify(batch, null, 2));
  } finally {
    await pool.end();
  }
}
