-- Applied: 2026-02-19
-- Payment settlement attempts and immutable ledger audit events.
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

CREATE INDEX payment_attempts_invoice_state_idx ON payment_attempts (invoice_id, state);
CREATE INDEX ledger_audit_events_invoice_idx ON ledger_audit_events (invoice_id, occurred_at DESC);
