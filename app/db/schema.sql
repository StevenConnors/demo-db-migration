CREATE TABLE invoices (
  id text PRIMARY KEY,
  customer_name text NOT NULL,
  amount_dollars numeric(12, 2) NOT NULL,
  tax_exempt boolean NOT NULL DEFAULT false,
  account_id text,
  billing_cycle text NOT NULL DEFAULT 'monthly',
  due_date date
);

CREATE TABLE customers (
  id text PRIMARY KEY,
  name text NOT NULL,
  tier text NOT NULL DEFAULT 'standard',
  credit_limit_dollars numeric(12, 2) NOT NULL DEFAULT 50000.00,
  billing_email text NOT NULL,
  payment_terms_days integer NOT NULL DEFAULT 30,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE invoice_line_items (
  id bigserial PRIMARY KEY,
  invoice_id text NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
  sku text NOT NULL,
  description text NOT NULL,
  quantity integer NOT NULL CHECK (quantity <> 0),
  unit_price_dollars numeric(12, 2) NOT NULL
);

CREATE TABLE payment_attempts (
  id text PRIMARY KEY,
  invoice_id text NOT NULL REFERENCES invoices (id) ON DELETE RESTRICT,
  provider text NOT NULL,
  provider_ref text,
  state text NOT NULL,
  amount_dollars numeric(12, 2) NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ledger_audit_events (
  id bigserial PRIMARY KEY,
  invoice_id text NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
  event_type text NOT NULL,
  actor text NOT NULL,
  delta_dollars numeric(12, 2) NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX invoices_account_due_idx ON invoices (account_id, due_date);
CREATE INDEX invoice_line_items_invoice_idx ON invoice_line_items (invoice_id);
CREATE INDEX payment_attempts_invoice_state_idx ON payment_attempts (invoice_id, state);
CREATE INDEX ledger_audit_events_invoice_idx ON ledger_audit_events (invoice_id, occurred_at DESC);

CREATE VIEW account_balance_summary AS
SELECT
  customer_name,
  COUNT(*)::integer AS invoice_count,
  COALESCE(SUM(amount_dollars), 0)::numeric(14, 2) AS net_billed_dollars,
  COALESCE(SUM(CASE WHEN amount_dollars < 0 THEN amount_dollars ELSE 0 END), 0)::numeric(14, 2) AS credit_memos_dollars,
  COALESCE(SUM(CASE WHEN tax_exempt THEN amount_dollars ELSE 0 END), 0)::numeric(14, 2) AS tax_exempt_dollars
FROM invoices
GROUP BY customer_name;
