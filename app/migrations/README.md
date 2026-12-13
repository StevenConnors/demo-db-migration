# Database Migrations

Schema changes for `billing-platform` live here and are reviewed under an **expand-contract** rollout policy because multiple services (`billing`, `invoicing`, `reporting`) and background workers (`dunning`, `ledger-export`) share the same PostgreSQL database during rolling deploys.

## Applied baseline migrations
- `0001_create_invoices_and_customers.sql` — Core `invoices` and `customers` tables
- `0002_add_invoice_line_items.sql` — Per-invoice `invoice_line_items` table
- `0003_add_payment_attempts_and_audit.sql` — `payment_attempts` and `ledger_audit_events`
- `0004_create_account_balance_view.sql` — `account_balance_summary` reporting view

## Authoring rules for new PRs
1. Keep every expand migration backward-compatible with currently deployed readers and writers.
2. Never fold bulk `UPDATE` backfills or destructive `DROP` / `ALTER TYPE` changes into an expand PR.
3. Build indexes on live tables with `CREATE INDEX CONCURRENTLY` in a standalone migration file.
4. Preserve signed credit notes (negative `amount_dollars`) and full `numeric(12, 2)` enterprise amounts (`±9,999,999,999.99`).
