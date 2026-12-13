// Finance reporting & GL close queries.
// All totals aggregate signed invoices.amount_dollars (including negative credit notes).

export const accountBalanceReport = `
  SELECT
    s.customer_name,
    c.tier,
    c.credit_limit_dollars::text AS credit_limit_dollars,
    s.invoice_count,
    s.net_billed_dollars::text AS net_billed_dollars,
    s.credit_memos_dollars::text AS credit_memos_dollars,
    s.tax_exempt_dollars::text AS tax_exempt_dollars
  FROM account_balance_summary s
  LEFT JOIN customers c ON c.name = s.customer_name
  ORDER BY s.customer_name
`;

export const lineItemVarianceCheck = `
  SELECT
    i.id,
    i.amount_dollars::text AS invoice_dollars,
    COALESCE(SUM(li.quantity * li.unit_price_dollars), 0)::text AS line_items_dollars
  FROM invoices i
  JOIN invoice_line_items li ON li.invoice_id = i.id
  GROUP BY i.id, i.amount_dollars
  HAVING i.amount_dollars <> COALESCE(SUM(li.quantity * li.unit_price_dollars), 0)
  ORDER BY i.id
`;

export const auditTrailSummary = `
  SELECT
    invoice_id,
    COUNT(*)::integer AS event_count,
    COALESCE(SUM(delta_dollars), 0)::text AS net_delta_dollars
  FROM ledger_audit_events
  GROUP BY invoice_id
  ORDER BY invoice_id
`;
