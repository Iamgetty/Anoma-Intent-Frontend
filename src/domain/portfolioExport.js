import { downloadCsv, serializeCsvRows } from "./csv";
import { getAsset } from "./assets";

function ownDataValue(record, field) {
  if (!record || typeof record !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, field);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

const PORTFOLIO_COLUMNS = [
  "asset",
  "asset_name",
  "balance",
  "price_usd",
  "value_usd",
  "allocation_percent",
  "valuation_status",
];

/**
 * Export calculated portfolio rows without inventing missing prices or values.
 * Amounts and calculated USD values remain base-10 strings where supplied.
 */
export function createPortfolioCsv(assets = []) {
  const rows = [PORTFOLIO_COLUMNS];
  (Array.isArray(assets) ? assets : []).forEach((asset) => {
    if (!asset || typeof asset !== "object") return;
    const symbol = ownDataValue(asset, "symbol");
    const amount = ownDataValue(asset, "amount");
    const priceUsd = ownDataValue(asset, "priceUsd");
    const valueUsd = ownDataValue(asset, "valueUsd");
    const allocationPercent = ownDataValue(asset, "allocationPercent");
    const amountValid = typeof amount === "string" && amount.length > 0;
    const priceAvailable = priceUsd !== null && priceUsd !== undefined;
    const valueAvailable = valueUsd !== null && valueUsd !== undefined;
    rows.push([
      symbol,
      getAsset(symbol)?.name || "",
      amountValid ? amount : "",
      priceAvailable ? priceUsd : "",
      valueAvailable ? valueUsd : "",
      allocationPercent === null || allocationPercent === undefined ? "" : allocationPercent,
      !amountValid ? "invalid_balance" : !priceAvailable || !valueAvailable ? "price_unavailable" : "priced",
    ]);
  });
  return serializeCsvRows(rows);
}

export function downloadPortfolioCsv(csv, filename = "wallet-portfolio.csv") {
  return downloadCsv(csv, filename);
}
