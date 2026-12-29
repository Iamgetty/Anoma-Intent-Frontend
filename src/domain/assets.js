import { compareDecimals, formatDecimal } from "./decimal";

/**
 * Frontend asset references used for display and market-price lookup.
 * This registry is not a chain-token allowlist and does not assert contract addresses.
 */
export const ASSET_CATALOG = Object.freeze({
  BTC: Object.freeze({ symbol: "BTC", name: "Bitcoin", priceId: "bitcoin" }),
  ETH: Object.freeze({ symbol: "ETH", name: "Ethereum", priceId: "ethereum" }),
  BNB: Object.freeze({ symbol: "BNB", name: "BNB", priceId: "binancecoin" }),
  SOL: Object.freeze({ symbol: "SOL", name: "Solana", priceId: "solana" }),
  TRX: Object.freeze({ symbol: "TRX", name: "TRON", priceId: "tron" }),
  USDT: Object.freeze({ symbol: "USDT", name: "Tether", priceId: "tether" }),
  USDC: Object.freeze({ symbol: "USDC", name: "USD Coin", priceId: "usd-coin" }),
  XAN: Object.freeze({ symbol: "XAN", name: "Anoma", priceId: null }),
});

export const ASSET_SYMBOLS = Object.freeze(Object.keys(ASSET_CATALOG));

const MAX_ASSET_SYMBOL_LENGTH = 32;

function ownDataValue(record, field) {
  if (!record || typeof record !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, field);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

export function getAsset(symbol) {
  if (typeof symbol !== "string" || symbol.length > MAX_ASSET_SYMBOL_LENGTH) return null;
  const normalized = symbol.trim().toUpperCase();
  return Object.prototype.hasOwnProperty.call(ASSET_CATALOG, normalized)
    ? ASSET_CATALOG[normalized]
    : null;
}

/** Return a validated, canonical decimal quote without converting through Number. */
export function getAssetPriceDecimal(prices, symbol) {
  const asset = getAsset(symbol);
  if (!asset || !asset.priceId || !prices || typeof prices !== "object" || Array.isArray(prices) ||
      !Object.prototype.hasOwnProperty.call(prices, asset.priceId)) return null;
  const quote = ownDataValue(prices, asset.priceId);
  if (!quote || typeof quote !== "object" || Array.isArray(quote)) return null;
  const rawValue = ownDataValue(quote, "usd");
  if (
    (typeof rawValue !== "number" && typeof rawValue !== "string") ||
    (typeof rawValue === "string" && rawValue.trim() === "")
  ) return null;
  try {
    const value = formatDecimal(String(rawValue));
    return compareDecimals(value, "0") >= 0 ? value : null;
  } catch {
    return null;
  }
}

/** Legacy numeric quote accessor for non-financial display consumers. */
export function getAssetPrice(prices, symbol) {
  const value = getAssetPriceDecimal(prices, symbol);
  if (value === null) return null;
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : null;
}
