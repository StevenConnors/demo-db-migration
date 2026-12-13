-- Applied: 2025-11-02
-- Line-item breakdown for customer statements and nightly GL reconciliation.
CREATE TABLE invoice_line_items (
  id bigserial PRIMARY KEY,
  invoice_id text NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
  sku text NOT NULL,
  description text NOT NULL,
  quantity integer NOT NULL CHECK (quantity <> 0),
  unit_price_dollars numeric(12, 2) NOT NULL
);

CREATE INDEX invoice_line_items_invoice_idx ON invoice_line_items (invoice_id);
