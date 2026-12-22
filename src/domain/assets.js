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

export function getAsset(symbol) {
  if (typeof symbol !== "string") return null;
  return ASSET_CATALOG[symbol.trim().toUpperCase()] || null;
}

export function getAssetPrice(prices, symbol) {
  const asset = getAsset(symbol);
  if (!asset || !asset.priceId || !prices || typeof prices !== "object") return null;
  const quote = prices[asset.priceId];
  const value = quote && Number(quote.usd);
  return Number.isFinite(value) && value >= 0 ? value : null;
}
