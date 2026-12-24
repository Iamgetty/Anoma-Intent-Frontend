import { downloadCsv, serializeCsvRows } from "./csv";
import { getAsset } from "./assets";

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
    const amountValid = typeof asset.amount === "string" && asset.amount.length > 0;
    const priceAvailable = asset.priceUsd !== null && asset.priceUsd !== undefined;
    const valueAvailable = asset.valueUsd !== null && asset.valueUsd !== undefined;
    rows.push([
      asset.symbol,
      getAsset(asset.symbol)?.name || "",
      amountValid ? asset.amount : "",
      priceAvailable ? asset.priceUsd : "",
      valueAvailable ? asset.valueUsd : "",
      asset.allocationPercent === null || asset.allocationPercent === undefined ? "" : asset.allocationPercent,
      !amountValid ? "invalid_balance" : !priceAvailable || !valueAvailable ? "price_unavailable" : "priced",
    ]);
  });
  return serializeCsvRows(rows);
}

export function downloadPortfolioCsv(csv, filename = "wallet-portfolio.csv") {
  return downloadCsv(csv, filename);
}
