# demo-db-migration

A small billing platform with two HTTP services (`billing` and `invoicing`) sharing one PostgreSQL database, where invoice amounts are stored as `amount_dollars` and credit notes are stored as negative amounts. See [`app/README.md`](app/README.md) for the layout.

Schema migrations are proposed as SQL files under `app/migrations/`. The [Migration Engineer agent](https://github.com/StevenConnors/migration-release-gate) reviews migration pull requests against this repository.

## Tests

The service tests need PostgreSQL on `127.0.0.1:54329`:

```sh
cd app
npm ci
sh scripts/release-db.sh up
node --test test/*.test.mjs
```
