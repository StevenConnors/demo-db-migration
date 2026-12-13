import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import pg from "pg";
import { issueCreditNote, listCreditNotes } from "../services/billing/credit-notes.mjs";
import { recordPaymentAttempt } from "../services/billing/webhooks.mjs";
import { buildInvoiceStatement, getCustomerBalance } from "../services/invoicing/statements.mjs";
import { runFinanceReconciliation } from "../services/reporting/reconciler.mjs";
import { findOverdueInvoices } from "../workers/dunning.mjs";
import { exportLedgerBatch } from "../workers/ledger-export.mjs";
import { applyPendingMigrations, listPendingMigrations } from "../scripts/migrate.mjs";

const baseUrl = process.env.DATABASE_URL ?? "postgres://release:release@127.0.0.1:54329/postgres";

function dbUrl(name) {
  const url = new URL(baseUrl);
  url.pathname = `/${name}`;
  return url.toString();
}

test("multi-table billing domain: statements, credit notes, webhooks, dunning, reconciliation, and ledger export", async () => {
  const dbName = `billing_domain_${process.pid}_${Date.now()}`;
  const admin = new pg.Client({ connectionString: dbUrl("postgres") });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${dbName}`);

  const pool = new pg.Pool({ connectionString: dbUrl(dbName), max: 4 });
  pool.on("error", () => {});
  try {
    const root = path.resolve(import.meta.dirname, "..");
    await pool.query(readFileSync(path.join(root, "db/schema.sql"), "utf8"));
    await pool.query(readFileSync(path.join(root, "fixtures/seed.sql"), "utf8"));

    // 1. Customer statement joins invoices, line items, and payment attempts
    const statement = await buildInvoiceStatement(pool, "inv-1001");
    assert.ok(statement);
    assert.equal(statement.formatted_total, "$120.50");
    assert.equal(statement.line_items.length, 2);
    assert.equal(statement.payment_attempts.length, 1);

    // 2. Issuing a credit note stores a negative amount_dollars row + audit event
    await issueCreditNote(pool, {
      id: "inv-credit-1",
      customerName: "Northwind Freight",
      amountDollars: "-15.00",
      reason: "sla_refund",
    });
    const credits = await listCreditNotes(pool);
    assert.equal(credits.length, 1);
    assert.equal(credits[0].amount_dollars, "-15.00");

    // Reject positive amounts on credit-note endpoint
    await assert.rejects(
      issueCreditNote(pool, {
        id: "inv-bad-credit",
        customerName: "Northwind Freight",
        amountDollars: "10.00",
      }),
      /strictly negative/,
    );

    // 3. Account balance view reflects net revenue and credit memos accurately
    const balance = await getCustomerBalance(pool, "Northwind Freight");
    assert.equal(balance.invoice_count, 2);
    assert.equal(balance.net_billed_dollars, "105.50");
    assert.equal(balance.credit_memos_dollars, "-15.00");

    // 4. Dunning worker finds overdue unsettled invoice inv-1003 and ignores settled/credit rows
    const overdueBefore = await findOverdueInvoices(pool, "2026-12-13");
    assert.deepEqual(
      overdueBefore.map((r) => r.id),
      ["inv-1003"],
    );

    // Settling inv-1003 via webhook clears it from dunning
    await recordPaymentAttempt(pool, {
      id: "pay-9002",
      invoiceId: "inv-1003",
      provider: "ach",
      providerRef: "ach_7712fabrikam",
      state: "settled",
      amountDollars: "88.25",
    });
    const overdueAfter = await findOverdueInvoices(pool, "2026-12-13");
    assert.equal(overdueAfter.length, 0);

    // 5. Nightly finance reconciliation passes with zero line-item variances
    const recon = await runFinanceReconciliation(pool);
    assert.equal(recon.ok, true);
    assert.equal(recon.lineItemVariances.length, 0);
    assert.equal(recon.accounts.length, 3);

    // 6. ERP ledger export preserves signed credit notes alongside standard invoices
    const exported = await exportLedgerBatch(pool);
    assert.equal(exported.rowCount, 4);
    const creditRow = exported.rows.find((r) => r.invoice_id === "inv-credit-1");
    assert.equal(creditRow.is_credit_note, true);
    assert.equal(creditRow.amount_dollars, "-15.00");
  } finally {
    await pool.end();
    await admin.query(
      "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()",
      [dbName],
    );
    await admin.query(`DROP DATABASE IF EXISTS ${dbName}`);
    await admin.end();
  }
});

test("sequential migrations in app/migrations/ apply cleanly and idempotently", async () => {
  const dbName = `billing_migrations_${process.pid}_${Date.now()}`;
  const admin = new pg.Client({ connectionString: dbUrl("postgres") });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${dbName}`);

  const pool = new pg.Pool({ connectionString: dbUrl(dbName), max: 2 });
  pool.on("error", () => {});
  try {
    const applied = await applyPendingMigrations(pool);
    assert.ok(applied.length >= 4);
    assert.equal(applied[0], "0001_create_invoices_and_customers.sql");

    // Re-running is a no-op
    const remaining = await listPendingMigrations(pool);
    assert.equal(remaining.length, 0);

    // Seed data works identically against the migrated schema
    const root = path.resolve(import.meta.dirname, "..");
    await pool.query(readFileSync(path.join(root, "fixtures/seed.sql"), "utf8"));
    const recon = await runFinanceReconciliation(pool);
    assert.equal(recon.ok, true);
  } finally {
    await pool.end();
    await admin.query(
      "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()",
      [dbName],
    );
    await admin.query(`DROP DATABASE IF EXISTS ${dbName}`);
    await admin.end();
  }
});
