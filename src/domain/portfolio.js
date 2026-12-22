import { getAssetPrice } from "./assets";

/**
 * Produces display-only portfolio valuations from supplied balances and quotes.
 * Unpriced assets remain explicitly unpriced; this never substitutes a zero quote.
 */
export function calculatePortfolio(balances, prices) {
  if (!balances || typeof balances !== "object" || Array.isArray(balances)) {
    return Object.freeze({
      assets: Object.freeze([]),
      pricedValueUsd: null,
      isComplete: false,
      unpricedSymbols: Object.freeze([]),
    });
  }

  const assets = [];
  const unpricedSymbols = [];
  let pricedValueUsd = 0;

  Object.entries(balances).forEach(([symbol, rawAmount]) => {
    const amount = Number(rawAmount);
    if (!Number.isFinite(amount) || amount < 0) return;
    const priceUsd = getAssetPrice(prices, symbol);
    const valueUsd = priceUsd === null ? null : amount * priceUsd;
    if (valueUsd === null) {
      unpricedSymbols.push(symbol);
    } else {
      pricedValueUsd += valueUsd;
    }
    assets.push(Object.freeze({ symbol, amount, priceUsd, valueUsd }));
  });

  const isComplete = assets.length > 0 && unpricedSymbols.length === 0;
  return Object.freeze({
    assets: Object.freeze(assets),
    pricedValueUsd,
    isComplete,
    unpricedSymbols: Object.freeze(unpricedSymbols),
  });
}
