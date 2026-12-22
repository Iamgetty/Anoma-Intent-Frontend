import { addDecimals, formatDecimalFixed, multiplyDecimals, parseDecimal } from "./decimal";

export function calculatePortfolioValuation(balances, getPriceUSD) {
  if (!balances || typeof balances !== "object" || Array.isArray(balances)) throw new TypeError("Portfolio balances must be an object.");
  if (typeof getPriceUSD !== "function") throw new TypeError("A market-price resolver is required.");
  let subtotal = "0";
  let complete = true;
  const assets = Object.entries(balances).map(([symbol, rawAmount]) => {
    try {
      const parsed = parseDecimal(String(rawAmount));
      if (BigInt(parsed.coefficient) < 0n) throw new Error("Negative balance");
    } catch {
      complete = false;
      return Object.freeze({ symbol, amount: String(rawAmount), priceUsd: null, valueUsd: null, unavailableReason: "Invalid balance amount" });
    }
    let quote;
    try { quote = getPriceUSD(symbol); } catch { quote = null; }
    if (quote === null || quote === undefined || !Number.isFinite(Number(quote)) || Number(quote) < 0) {
      complete = false;
      return Object.freeze({ symbol, amount: String(rawAmount), priceUsd: null, valueUsd: null, unavailableReason: "Price unavailable" });
    }
    try {
      const priceUsd = String(quote);
      const valueUsd = multiplyDecimals(String(rawAmount), priceUsd);
      subtotal = addDecimals(subtotal, valueUsd);
      return Object.freeze({ symbol, amount: String(rawAmount), priceUsd, valueUsd, unavailableReason: null });
    } catch {
      complete = false;
      return Object.freeze({ symbol, amount: String(rawAmount), priceUsd: null, valueUsd: null, unavailableReason: "Unable to calculate valuation" });
    }
  });
  return Object.freeze({
    assets: Object.freeze(assets),
    knownSubtotalUsd: subtotal,
    knownSubtotalFormatted: formatDecimalFixed(subtotal, 2),
    totalUsd: complete ? subtotal : null,
    totalFormatted: complete ? formatDecimalFixed(subtotal, 2) : null,
    complete,
    unavailableSymbols: Object.freeze(assets.filter((asset) => asset.valueUsd === null).map((asset) => asset.symbol)),
  });
}
