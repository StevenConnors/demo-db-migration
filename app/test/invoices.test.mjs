import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import pg from "pg";
import { sampleInvoices } from "../services/legacy-queries.mjs";

const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");

// Use only newly created databases on the local Postgres server, never billing.
async function setup(t, service) {
  const name = `invoice_test_${randomUUID().replaceAll("-", "")}`;
  const server = "postgres://release:release@127.0.0.1:54329";
  const admin = new pg.Client({ connectionString: `${server}/postgres` });
  const url = `${server}/${name}`;
  const db = new pg.Client({ connectionString: url });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE ${name}`);
  } catch (error) {
    await admin.end();
    throw error;
  }

  const child = fork(new URL(`../services/${service}/server.mjs`, import.meta.url), {
    env: { DATABASE_URL: url, PORT: "0" },
    execArgv: [],
    stdio: "ignore",
  });
  const closed = once(child, "close");
  t.after(async () => {
    child.kill();
    await closed;
    await db.end();
    try {
      await admin.query(`DROP DATABASE ${name}`);
    } finally {
      await admin.end();
    }
  });
  const [port] = await once(child, "message", { signal: AbortSignal.timeout(5000) });
  await db.connect();
  await db.query(schema);

  async function request(method, path = "/invoices", body, status = 200) {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: body === undefined ? {} : { "content-type": "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    const data = await res.json();
    assert.equal(res.status, status, JSON.stringify(data));
    if (method === "GET" && path === "/invoices") {
      assert.equal(res.headers.get("x-invoice-source"), "dollars");
    }
    return data;
  }
  return { db, request };
}

for (const service of ["billing", "invoicing"]) {
  test(`${service}: health, sample invoices, credit notes and large amounts`, async (t) => {
    const { request } = await setup(t, service);
    assert.deepEqual(await request("GET", "/health"), { service, ok: true });

    for (const sample of sampleInvoices) {
      await request("POST", "/invoices", sample, 201);
    }
    const large = {
      id: "inv-large",
      customer_name: "Enterprise Corp",
      amount_dollars: "25000000.00",
      tax_exempt: false,
    };
    await request("POST", "/invoices", large, 201);

    const rows = await request("GET", "/invoices");
    assert.deepEqual(rows, [large, ...sampleInvoices]);
  });

  test(`${service}: create, update, rounding and validation`, async (t) => {
    const { db, request } = await setup(t, service);
    const invoice = {
      id: "inv 1",
      customer_name: "Test",
      amount_dollars: "-9999999999.99",
      tax_exempt: true,
    };

    await request("POST", "/invoices", invoice, 201);
    assert.deepEqual(await request("GET", "/invoices"), [invoice]);

    for (const [input, expected] of [
      ["42.1", "42.10"],
      ["0", "0.00"],
      ["-0.005", "-0.01"],
      ["-15.00", "-15.00"],
      ["25000000.00", "25000000.00"],
      ["9999999999.99", "9999999999.99"],
    ]) {
      await request("PATCH", "/invoices/inv%201", { amount_dollars: input });
      assert.deepEqual(await request("GET", "/invoices"), [{ ...invoice, amount_dollars: expected }]);
    }

    await request("PATCH", "/invoices/missing", { amount_dollars: "1.23" }, 404);

    for (const invalid of [1.1, null, "NaN", "10000000000.00", "1e2"]) {
      await request("PATCH", "/invoices/inv%201", { amount_dollars: invalid }, 400);
    }
    assert.deepEqual(await request("GET", "/invoices"), [{ ...invoice, amount_dollars: "9999999999.99" }]);

    await request("POST", "/invoices", { ...invoice, id: "exponent", amount_dollars: " 1e2 " }, 201);
    assert.equal((await request("GET", "/invoices")).find((row) => row.id === "exponent").amount_dollars, "100.00");

    await request("POST", "/invoices", { ...invoice, id: "numeric-client", amount_dollars: 12.5 }, 201);
    const result = await db.query("SELECT amount_dollars FROM invoices WHERE id = 'numeric-client'");
    assert.equal(result.rows[0].amount_dollars, "12.50");

    for (const value of [" NaN ", "Infinity", "not money", {}, null]) {
      await request("POST", "/invoices", { ...invoice, id: "invalid", amount_dollars: value }, 400);
    }
  });
}
