# Billing platform

Billing and invoicing HTTP services sharing one PostgreSQL database. Invoice amounts are stored as `amount_dollars` (`numeric(12, 2)`), and credit notes are stored as negative amounts.

| Path | Role |
| --- | --- |
| `db/schema.sql`, `fixtures/seed.sql` | Baseline database schema and seed data. |
| `migrations/` | Incoming SQL schema migrations. |
| `services/legacy-queries.mjs` | SQL statements shared by both HTTP services and representative invoice payloads. |
| `services/http.mjs` | Shared HTTP server: `GET /health`, `GET /invoices`, `POST /invoices`, `PATCH /invoices/:id`. |
| `services/billing`, `services/invoicing` | Service entry points (`billing` on port 4181, `invoicing` on port 4182). |
| `test/invoices.test.mjs` | Integration tests for both services against temporary PostgreSQL databases. |
| `scripts/release-db.sh` | Starts local PostgreSQL on `127.0.0.1:54329` with Docker, or a local cluster when Docker is absent. |
| `environments/prod` | Production environment notes. |

`GET /invoices` returns amounts as decimal dollar strings with the `x-invoice-source: dollars` header. `PATCH /invoices/:id` expects a decimal string; `POST /invoices` also accepts numeric amounts.
