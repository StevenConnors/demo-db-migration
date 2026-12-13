INSERT INTO customers (id, name, tier, credit_limit_dollars, billing_email, payment_terms_days) VALUES
  ('acct-northwind', 'Northwind Freight', 'enterprise', 50000000.00, 'ap@northwind-freight.example', 45),
  ('acct-contoso', 'Contoso Clinic', 'nonprofit', 250000.00, 'billing@contoso-clinic.example', 30),
  ('acct-fabrikam', 'Fabrikam Auto', 'growth', 1500000.00, 'finance@fabrikam-auto.example', 30);

INSERT INTO invoices (id, customer_name, amount_dollars, tax_exempt, account_id, billing_cycle, due_date) VALUES
  ('inv-1001', 'Northwind Freight', 120.50, false, 'acct-northwind', 'monthly', DATE '2026-12-31'),
  ('inv-1002', 'Contoso Clinic', 0.00, true, 'acct-contoso', 'annual', DATE '2027-01-15'),
  ('inv-1003', 'Fabrikam Auto', 88.25, false, 'acct-fabrikam', 'monthly', DATE '2026-11-30');

INSERT INTO invoice_line_items (invoice_id, sku, description, quantity, unit_price_dollars) VALUES
  ('inv-1001', 'PLATFORM-PRO', 'Monthly platform subscription', 1, 100.00),
  ('inv-1001', 'USAGE-API', 'API metering overage (410k calls)', 1, 20.50),
  ('inv-1002', 'CLINIC-GRANT', 'Nonprofit sponsored tier', 1, 0.00),
  ('inv-1003', 'PLATFORM-GROWTH', 'Growth seat bundle', 1, 75.00),
  ('inv-1003', 'STORAGE-GB', 'Archive object storage', 1, 13.25);

INSERT INTO payment_attempts (id, invoice_id, provider, provider_ref, state, amount_dollars) VALUES
  ('pay-9001', 'inv-1001', 'stripe', 'ch_3Q9001northwind', 'settled', 120.50),
  ('pay-9002', 'inv-1003', 'ach', 'ach_7712fabrikam', 'pending', 88.25);

INSERT INTO ledger_audit_events (invoice_id, event_type, actor, delta_dollars) VALUES
  ('inv-1001', 'invoice.issued', 'billing-api', 120.50),
  ('inv-1002', 'invoice.issued', 'billing-api', 0.00),
  ('inv-1003', 'invoice.issued', 'billing-api', 88.25);
