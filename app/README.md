# Billing Platform (`app/`)

Multi-service PostgreSQL 16 billing application (`billing`, `invoicing`, `reporting`, `dunning`, `ledger-export`).

- Core invoice amounts are stored as `invoices.amount_dollars numeric(12, 2) NOT NULL` (`app/db/schema.sql`).
- Credit notes and refunds are represented as negative `amount_dollars` values (`app/services/billing/credit-notes.mjs`, `app/services/legacy-queries.mjs`).
- Enterprise annual commitments reach `$25,000,000.00+` within the full `±$9,999,999,999.99` domain (`app/lib/money.mjs`, `app/test/invoices.test.mjs`).
- Multiple independent consumers read `invoices.amount_dollars`, including the `account_balance_summary` SQL view (`app/services/reporting/queries.mjs`, `app/workers/dunning.mjs`, `app/workers/ledger-export.mjs`).

Run the full test suite against local PostgreSQL 16:

```bash
npm ci
npm test
```
