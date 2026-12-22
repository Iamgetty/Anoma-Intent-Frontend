import { compareDecimals, formatDecimal } from "./decimal";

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

export function getAsset(symbol) {
  if (typeof symbol !== "string") return null;
  return ASSET_CATALOG[symbol.trim().toUpperCase()] || null;
}

export function getAssetPrice(prices, symbol) {
  const asset = getAsset(symbol);
  if (!asset || !asset.priceId || !prices || typeof prices !== "object" || Array.isArray(prices)) return null;
  const quote = prices[asset.priceId];
  if (!quote || typeof quote !== "object" || Array.isArray(quote)) return null;
  const rawValue = quote.usd;
  if (
    (typeof rawValue !== "number" && typeof rawValue !== "string") ||
    (typeof rawValue === "string" && rawValue.trim() === "")
  ) return null;
  const value = typeof rawValue === "number" ? rawValue : Number(rawValue);
  return Number.isFinite(value) && value >= 0 ? value : null;
}


export function getAssetPriceDecimal(prices, symbol) {
  const asset = getAsset(symbol);
  if (!asset || !asset.priceId || !prices || typeof prices !== "object" || Array.isArray(prices)) return null;
  const quote = prices[asset.priceId];
  if (!quote || typeof quote !== "object" || Array.isArray(quote)) return null;
  const rawValue = quote.usd;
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

export function getAssetPrice(prices, symbol) {
  const value = getAssetPriceDecimal(prices, symbol);
  if (value === null) return null;
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : null;
}
