// SQL statements shared by the billing and invoicing HTTP services.
// Amounts are stored in dollars; credit notes are represented as negative amounts.

export const listInvoices =
  "SELECT id, customer_name, amount_dollars::text AS amount_dollars, tax_exempt FROM invoices ORDER BY id";

export const getInvoice =
  "SELECT id, customer_name, amount_dollars::text AS amount_dollars, tax_exempt FROM invoices WHERE id = $1";

export const insertInvoice =
  "INSERT INTO invoices (id, customer_name, amount_dollars, tax_exempt) VALUES ($1, $2, $3, $4)";

export const updateAmount =
  "UPDATE invoices SET amount_dollars = $2 WHERE id = $1";

// Representative invoice payloads used by the service tests, including a credit note.
export const sampleInvoices = [
  {
    id: "inv-sample-1",
    customer_name: "Northwind Freight",
    amount_dollars: "42.10",
    tax_exempt: false,
  },
  {
    id: "inv-sample-credit",
    customer_name: "Northwind Freight",
    amount_dollars: "-15.00",
    tax_exempt: false,
  },
];
