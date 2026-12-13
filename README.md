# demo-db-migration (`billing-platform`)

Multi-service billing, invoicing, finance reporting, and dunning platform backed by a shared PostgreSQL 16 database. This repository is the target application reviewed by the [Migration Engineer agent (`StevenConnors/migration-release-gate`)](https://github.com/StevenConnors/migration-release-gate).

Every pull request that adds or modifies SQL under `app/migrations/` is inspected automatically against the live services, workers, views, and tests in this repository — without shipping any agent fixtures or pre-baked rollout adapters inside the application repo.

## System Architecture

Multiple independent processes share one PostgreSQL 16 database during rolling deploys, which is why schema changes follow an **expand-contract** policy:

```mermaid
flowchart LR
  subgraph Clients["Callers & Triggers"]
    API["HTTP Clients"]
    WH["Stripe / ACH Webhooks"]
    CRON["Scheduled Jobs"]
  end

  subgraph Services["HTTP Services"]
    BILL["Billing API\napp/services/billing/server.mjs\nPOST/PATCH /invoices · /credits · /webhooks/payments"]
    INV["Invoicing API\napp/services/invoicing/server.mjs\nGET /invoices · /statement · /balance"]
  end

  subgraph Workers["Batch & Finance Consumers"]
    REP["Finance Reconciler\napp/services/reporting/reconciler.mjs"]
    DUN["Dunning Worker\napp/workers/dunning.mjs"]
    EXP["ERP Ledger Exporter\napp/workers/ledger-export.mjs"]
  end

  subgraph PG["PostgreSQL 16 (billing)"]
    TBL[("invoices · customers\ninvoice_line_items\npayment_attempts\nledger_audit_events")]
    VIEW[["account_balance_summary\n(SQL View on amount_dollars)"]]
  end

  subgraph Gate["External PR Review Plane"]
    AGENT["Migration Engineer Agent\nStevenConnors/migration-release-gate\nAST + Shadow PG Rehearsal + PR Review"]
  end

  API --> BILL
  API --> INV
  WH --> BILL
  CRON --> REP
  CRON --> DUN
  CRON --> EXP

  BILL -->|read / write signed amount_dollars| TBL
  INV -->|read invoices + line items + view| TBL
  INV --> VIEW
  REP -->|GL reconciliation| VIEW
  REP --> TBL
  DUN -->|overdue scan| TBL
  EXP -->|signed ERP export| TBL
  TBL --> VIEW

  PG -.->|"PRs touching app/migrations/*.sql"| AGENT
```

## Database Schema (ERD)

Defined in [`app/db/schema.sql`](app/db/schema.sql) and tracked via sequential baseline migrations `app/migrations/0001_*.sql`–`0004_*.sql`:

```mermaid
erDiagram
  customers {
    text id PK
    text name
    text tier
    numeric credit_limit_dollars
    text billing_email
    integer payment_terms_days
    timestamptz created_at
  }

  invoices {
    text id PK
    text customer_name
    numeric amount_dollars "numeric(12,2) · signed credits & ±9.99B"
    boolean tax_exempt
    text account_id
    text billing_cycle
    date due_date
  }

  invoice_line_items {
    bigserial id PK
    text invoice_id FK
    text sku
    text description
    integer quantity
    numeric unit_price_dollars
  }

  payment_attempts {
    text id PK
    text invoice_id FK
    text provider
    text provider_ref
    text state
    numeric amount_dollars
    timestamptz attempted_at
  }

  ledger_audit_events {
    bigserial id PK
    text invoice_id FK
    text event_type
    text actor
    numeric delta_dollars
    timestamptz occurred_at
  }

  account_balance_summary {
    text customer_name "VIEW on invoices"
    integer invoice_count
    numeric net_billed_dollars
    numeric credit_memos_dollars
    numeric tax_exempt_dollars
  }

  customers ||--o{ invoices : "account_id"
  invoices ||--o{ invoice_line_items : "invoice_id (CASCADE)"
  invoices ||--o{ payment_attempts : "invoice_id (RESTRICT)"
  invoices ||--o{ ledger_audit_events : "invoice_id (CASCADE)"
  invoices ||..o{ account_balance_summary : "aggregates amount_dollars"
```

### Non-negotiable domain invariants

- **Signed monetary domain (`numeric(12, 2)`):** `invoices.amount_dollars` supports enterprise annual contracts up to `+$9,999,999,999.99` (tested at `$25,000,000.00` and `$9,999,999,999.99`) and **negative credit notes** down to `-$9,999,999,999.99` (`app/services/billing/credit-notes.mjs`, `app/lib/money.mjs`).
- **Non-unique customer names:** Repeat invoices share the same `customer_name` (and `account_id`).
- **Dependent SQL view & multi-service readers:** `account_balance_summary`, `billing`, `invoicing`, `reporting`, `dunning`, and `ledger-export` all read `invoices.amount_dollars` directly.

## Services & Workers

| Component | Path | Responsibility |
| --- | --- | --- |
| **Billing API** | `app/services/billing/server.mjs` | Invoice writes, Stripe/ACH payment webhooks (`webhooks.mjs`), and signed credit memos (`credit-notes.mjs`) |
| **Invoicing API** | `app/services/invoicing/server.mjs` | Customer-facing invoice reads, line-item statements (`statements.mjs`), and account balances |
| **Finance Reporting** | `app/services/reporting/reconciler.mjs` | Nightly GL reconciliation against `account_balance_summary`, line items, and audit events |
| **Dunning Worker** | `app/workers/dunning.mjs` | Scans overdue unsettled invoices joined with `customers` |
| **Ledger Exporter** | `app/workers/ledger-export.mjs` | Streams signed `amount_dollars` and `ledger_audit_events` for ERP batch sync |
| **Migration Runner** | `app/scripts/migrate.mjs` | Applies sequential `app/migrations/*.sql` files tracked in `schema_migrations` |

## Open Demo Input PRs (Do Not Merge)

These open PRs exercise different failure and success modes of the [Migration Engineer agent](https://github.com/StevenConnors/migration-release-gate):

| PR | Migration | Why it exists | Agent verdict |
| --- | --- | --- | --- |
| [PR #4](https://github.com/StevenConnors/demo-db-migration/pull/4) | `app/migrations/add-invoice-currency.sql` | Safe additive nullable column (`ADD COLUMN currency text;`) | **Safe Expand (`approve`)** — AST + shadow Postgres probes pass |
| [PR #2](https://github.com/StevenConnors/demo-db-migration/pull/2) | `app/migrations/invoice-cents.sql` | Subtle domain defect: passes static AST as `expand`, yet `integer` overflows `$25M+` (`22003`) and `CHECK (amount_cents >= 0) NOT VALID` rejects credit notes (`23514`) | **Changes Requested** — inline `bigint` suggestion + rollout handoff |
| [PR #5](https://github.com/StevenConnors/demo-db-migration/pull/5) | `app/migrations/index-customer-name.sql` | Write-locking hazard: plain `CREATE INDEX` blocks billing & invoicing writes | **Changes Requested** — inline `CREATE INDEX CONCURRENTLY` suggestion |

## Local Development & Tests

The service and domain integration tests expect PostgreSQL 16 on `127.0.0.1:54329`:

```sh
cd app
npm ci
sh scripts/release-db.sh up
npm test
```

See [`app/docs/schema-overview.md`](app/docs/schema-overview.md) and [`app/migrations/README.md`](app/migrations/README.md) for schema conventions.
