# demo-db-migration (`billing-platform`)

Multi-service billing, invoicing, finance reporting, and dunning platform backed by PostgreSQL 16. This repository serves as the target application reviewed by the [Migration Engineer agent](https://github.com/StevenConnors/migration-release-gate).

## Services & Workers

| Component | Path | Responsibility |
| --- | --- | --- |
| **Billing API** | `app/services/billing/server.mjs` | Invoice writes, payment webhooks (`webhooks.mjs`), and signed credit memos (`credit-notes.mjs`) |
| **Invoicing API** | `app/services/invoicing/server.mjs` | Customer-facing invoice reads, line-item statements (`statements.mjs`), and account balances |
| **Finance Reporting** | `app/services/reporting/reconciler.mjs` | Nightly GL reconciliation against `account_balance_summary`, line items, and audit events |
| **Dunning Worker** | `app/workers/dunning.mjs` | Scans overdue unsettled invoices joined with `customers` |
| **Ledger Exporter** | `app/workers/ledger-export.mjs` | Streams signed `amount_dollars` and `ledger_audit_events` for ERP batch sync |

## Database Schema

Defined in `app/db/schema.sql` and tracked via sequential migrations `app/migrations/0001_*.sql`–`0004_*.sql`:

- `invoices` — Primary ledger (`amount_dollars numeric(12, 2)`, supporting `±$9,999,999,999.99` and negative credit notes)
- `customers` — Account tier, credit limits, billing email, and payment terms
- `invoice_line_items` — Per-SKU line items referencing `invoices(id)`
- `payment_attempts` — Stripe/ACH payment settlement records referencing `invoices(id)`
- `ledger_audit_events` — Append-only monetary audit trail referencing `invoices(id)`
- `account_balance_summary` — SQL view aggregating net revenue, credit memos, and tax-exempt totals from `invoices.amount_dollars`

## Tests

The service and domain tests need PostgreSQL on `127.0.0.1:54329`:

```sh
cd app
npm ci
sh scripts/release-db.sh up
npm test
```

See `app/docs/schema-overview.md` and `app/migrations/README.md` for expand-contract schema rules.
