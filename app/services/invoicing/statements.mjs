// Customer-facing statement assembly across invoices, line items, and payment attempts.

import { formatUsd } from "../../lib/money.mjs";
import { getInvoice } from "../legacy-queries.mjs";

export async function buildInvoiceStatement(pool, invoiceId) {
  const { rows: invoiceRows } = await pool.query(getInvoice, [invoiceId]);
  if (!invoiceRows.length) return null;
  const invoice = invoiceRows[0];

  const [linesRes, paymentsRes] = await Promise.all([
    pool.query(
      `SELECT id, sku, description, quantity, unit_price_dollars::text AS unit_price_dollars
       FROM invoice_line_items
       WHERE invoice_id = $1
       ORDER BY id`,
      [invoiceId],
    ),
    pool.query(
      `SELECT id, provider, state, amount_dollars::text AS amount_dollars, attempted_at
       FROM payment_attempts
       WHERE invoice_id = $1
       ORDER BY attempted_at ASC`,
      [invoiceId],
    ),
  ]);

  return {
    invoice,
    formatted_total: formatUsd(invoice.amount_dollars),
    line_items: linesRes.rows,
    payment_attempts: paymentsRes.rows,
  };
}

export async function getCustomerBalance(pool, customerName) {
  const { rows } = await pool.query(
    `SELECT customer_name, invoice_count, net_billed_dollars::text AS net_billed_dollars,
            credit_memos_dollars::text AS credit_memos_dollars,
            tax_exempt_dollars::text AS tax_exempt_dollars
     FROM account_balance_summary
     WHERE customer_name = $1`,
    [customerName],
  );
  return rows[0] ?? null;
}

export async function invoicingRoutes({ req, res, pool, send }) {
  const stmtMatch = req.method === "GET" && /^\/invoices\/([^/?]+)\/statement$/.exec(req.url);
  if (stmtMatch) {
    const id = decodeURIComponent(stmtMatch[1]);
    const statement = await buildInvoiceStatement(pool, id);
    if (!statement) {
      send(res, 404, { error: "invoice not found" });
      return true;
    }
    send(res, 200, statement);
    return true;
  }

  const balMatch = req.method === "GET" && /^\/customers\/([^/?]+)\/balance$/.exec(req.url);
  if (balMatch) {
    const customerName = decodeURIComponent(balMatch[1]);
    const summary = await getCustomerBalance(pool, customerName);
    if (!summary) {
      send(res, 404, { error: "customer balance not found" });
      return true;
    }
    send(res, 200, summary);
    return true;
  }

  return false;
}
