-- Applied: 2025-09-14
-- Initial core billing tables for customers and invoices.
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

CREATE INDEX invoices_account_due_idx ON invoices (account_id, due_date);
