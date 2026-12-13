# Billing Platform Schema Overview

`billing-platform` runs multiple independent processes against a single PostgreSQL 16 database:

| Process | Entrypoint | Reads | Writes |
| --- | --- | --- | --- |
| Billing API | `app/services/billing/server.mjs` | `invoices`, `customers`, `payment_attempts` | `invoices`, `payment_attempts`, `ledger_audit_events` |
| Invoicing API | `app/services/invoicing/server.mjs` | `invoices`, `customers`, `invoice_line_items`, `payment_attempts` | `invoices` |
| Finance Reporting | `app/services/reporting/reconciler.mjs` | `account_balance_summary`, `invoices`, `invoice_line_items`, `ledger_audit_events` | Read-only |
| Dunning Worker | `app/workers/dunning.mjs` | `invoices`, `customers` | Read-only (emits notifications) |
| Ledger Exporter | `app/workers/ledger-export.mjs` | `invoices`, `ledger_audit_events` | Read-only (ERP export) |

## Non-negotiable domain invariants

1. **Signed monetary domain (`numeric(12, 2)`):** `invoices.amount_dollars` supports full enterprise contracts up to `+$9,999,999,999.99` (e.g. `$25,000,000.00` annual commitments) as well as **negative credit notes** down to `-$9,999,999,999.99` (refunds, SLA credits, adjustments).
2. **Repeat customer names:** Multiple invoices share the same `customer_name` (and `account_id`); `customer_name` is never unique.
3. **Zero-downtime rolling deploys:** Billing and invoicing servers roll independently. Any schema change to `invoices` must keep existing `amount_dollars` reads and writes working for older service instances.
4. **Dependent views:** `account_balance_summary` aggregates `invoices.amount_dollars` directly; altering or dropping `amount_dollars` breaks reporting and ERP reconciliation.
