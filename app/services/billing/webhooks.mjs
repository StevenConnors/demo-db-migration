// Billing payment webhook routes (Stripe / ACH settlement and refund credit memos).

import { issueCreditNote, listCreditNotes } from "./credit-notes.mjs";

export async function recordPaymentAttempt(pool, { id, invoiceId, provider, providerRef, state, amountDollars }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO payment_attempts (id, invoice_id, provider, provider_ref, state, amount_dollars)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET state = EXCLUDED.state, provider_ref = EXCLUDED.provider_ref`,
      [id, invoiceId, provider, providerRef ?? null, state, String(amountDollars)],
    );
    await client.query(
      `INSERT INTO ledger_audit_events (invoice_id, event_type, actor, delta_dollars)
       VALUES ($1, $2, $3, $4)`,
      [invoiceId, `payment.${state}`, `${provider}-webhook`, String(amountDollars)],
    );
    await client.query("COMMIT");
    return { id, invoice_id: invoiceId, state };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function billingRoutes({ req, res, pool, send, readJson }) {
  if (req.method === "GET" && req.url === "/credits") {
    const credits = await listCreditNotes(pool);
    send(res, 200, credits);
    return true;
  }

  if (req.method === "POST" && req.url === "/credits") {
    const body = await readJson(req);
    try {
      const credit = await issueCreditNote(pool, {
        id: body.id,
        customerName: body.customer_name,
        amountDollars: body.amount_dollars,
        reason: body.reason,
      });
      send(res, 201, credit);
    } catch (error) {
      send(res, 400, { error: error instanceof Error ? error.message : String(error) });
    }
    return true;
  }

  if (req.method === "POST" && req.url === "/webhooks/payments") {
    const body = await readJson(req);
    if (!body?.id || !body?.invoice_id || !body?.provider || !body?.state) {
      send(res, 400, { error: "missing required payment webhook fields" });
      return true;
    }
    const result = await recordPaymentAttempt(pool, {
      id: body.id,
      invoiceId: body.invoice_id,
      provider: body.provider,
      providerRef: body.provider_ref,
      state: body.state,
      amountDollars: body.amount_dollars,
    });
    send(res, 201, result);
    return true;
  }

  return false;
}
