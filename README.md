# demo-db-migration

A small billing platform that the [Migration Engineer agent](https://github.com/StevenConnors/migration-release-gate) reviews. Billing and invoicing are two HTTP services on one Postgres database, with money stored as `amount_dollars`. See [`app/README.md`](app/README.md) for the layout.

Migration pull requests add one file under `app/migrations/`. The agent listens for them, reproduces failures against a shadow copy of this app and proposes a reviewed alternative. It never pushes, posts or merges here.

## Tests

The service tests need the release Postgres on 127.0.0.1:54329:

```sh
cd app
npm ci
sh scripts/release-db.sh up
node --test test/*.test.mjs
```
