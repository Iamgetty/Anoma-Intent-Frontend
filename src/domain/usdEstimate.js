import { getAssetPrice } from "./assets";
import { compareDecimals, formatDecimal, multiplyDecimals } from "./decimal";

/**
 * Estimate the USD value of an entered amount using only a supplied market quote.
 * Returns null when the amount or quote is unavailable; never invents a fallback.
 */
export function estimateUsdValue(amount, asset, prices) {
  if (typeof amount !== "string" || !amount.trim() || typeof asset !== "string" || !asset) return null;
  try {
    if (compareDecimals(amount, "0") < 0) return null;
    const price = getAssetPrice(prices, asset);
    if (price === null) return null;
    return multiplyDecimals(formatDecimal(amount), String(price));
  } catch {
    return null;
  }
}
