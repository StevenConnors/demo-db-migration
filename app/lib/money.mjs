// Shared monetary formatting and validation helpers for dollar-denominated storage.
// All billing tables currently store signed numeric(12, 2) dollar amounts
// (range: -9,999,999,999.99 to +9,999,999,999.99).

export const MAX_AMOUNT_DOLLARS = "9999999999.99";
export const MIN_AMOUNT_DOLLARS = "-9999999999.99";

export function isDecimalString(value) {
  return typeof value === "string" && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim());
}

export function isCreditNoteAmount(amountDollars) {
  return Number(amountDollars) < 0;
}

export function formatUsd(amountDollars) {
  const num = Number(amountDollars);
  if (!Number.isFinite(num)) return String(amountDollars);
  const abs = Math.abs(num).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-$${abs}` : `$${abs}`;
}
