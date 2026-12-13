// Billing credit-note issuance and enterprise contract amount helpers.
// Credit notes are persisted as negative invoices.amount_dollars rows and
// audited in ledger_audit_events so finance reconciliation stays balanced.

import { isCreditNoteAmount, isDecimalString } from "../../lib/money.mjs";
import { insertInvoice } from "../legacy-queries.mjs";

export async function issueCreditNote(pool, { id, customerName, amountDollars, reason, actor = "billing-api" }) {
  if (!isDecimalString(String(amountDollars)) || !isCreditNoteAmount(amountDollars)) {
    throw new Error("Credit notes must carry a strictly negative amount_dollars value (e.g. '-15.00').");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(insertInvoice, [id, customerName, String(amountDollars), false]);
    await client.query(
      `INSERT INTO ledger_audit_events (invoice_id, event_type, actor, delta_dollars)
       VALUES ($1, $2, $3, $4)`,
      [id, reason ? `credit_note.${reason}` : "credit_note.issued", actor, String(amountDollars)],
    );
    await client.query("COMMIT");
    return { id, customer_name: customerName, amount_dollars: String(amountDollars) };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function listCreditNotes(pool) {
  const { rows } = await pool.query(
    `SELECT id, customer_name, amount_dollars::text AS amount_dollars, account_id
     FROM invoices
     WHERE amount_dollars < 0
     ORDER BY id`,
  );
  return rows;
}
