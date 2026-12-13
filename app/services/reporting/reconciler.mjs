// Nightly finance reconciliation verifying line-item totals, credit notes,
// and account balance rollups across invoices and ledger_audit_events.

import { fileURLToPath } from "node:url";
import { createPool } from "../../lib/db.mjs";
import { accountBalanceReport, auditTrailSummary, lineItemVarianceCheck } from "./queries.mjs";

export async function runFinanceReconciliation(pool) {
  const [balances, variances, audits] = await Promise.all([
    pool.query(accountBalanceReport),
    pool.query(lineItemVarianceCheck),
    pool.query(auditTrailSummary),
  ]);

  return {
    ok: variances.rows.length === 0,
    accounts: balances.rows,
    lineItemVariances: variances.rows,
    auditSummary: audits.rows,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pool = createPool();
  try {
    const report = await runFinanceReconciliation(pool);
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
