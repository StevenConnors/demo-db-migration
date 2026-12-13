-- Applied: 2026-06-08
-- Finance reporting view aggregating net revenue, credit memos, and tax-exempt totals.
CREATE VIEW account_balance_summary AS
SELECT
  customer_name,
  COUNT(*)::integer AS invoice_count,
  COALESCE(SUM(amount_dollars), 0)::numeric(14, 2) AS net_billed_dollars,
  COALESCE(SUM(CASE WHEN amount_dollars < 0 THEN amount_dollars ELSE 0 END), 0)::numeric(14, 2) AS credit_memos_dollars,
  COALESCE(SUM(CASE WHEN tax_exempt THEN amount_dollars ELSE 0 END), 0)::numeric(14, 2) AS tax_exempt_dollars
FROM invoices
GROUP BY customer_name;
