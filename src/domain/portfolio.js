import { addDecimals, compareDecimals, divideDecimals, formatDecimal, multiplyDecimals } from "./decimal";
import { getAssetPriceDecimal } from "./assets";

export function calculatePortfolio(balances, prices) {
  if (!balances || typeof balances !== "object" || Array.isArray(balances)) {
    return Object.freeze({ assets: Object.freeze([]), pricedValueUsd: null, isComplete: false, unpricedSymbols: Object.freeze([]), invalidSymbols: Object.freeze([]) });
  }
  const assets = [];
  const unpricedSymbols = [];
  const invalidSymbols = [];
  let pricedValueUsd = null;
  Object.entries(balances).forEach(([symbol, rawAmount]) => {
    let amount = null;
    try {
      if (compareDecimals(rawAmount, "0") >= 0) amount = formatDecimal(rawAmount);
    } catch {
      amount = null;
    }
    if (amount === null) {
      invalidSymbols.push(symbol);
      assets.push(Object.freeze({ symbol, amount: null, priceUsd: null, valueUsd: null }));
      return;
    }
    const priceUsd = getAssetPrice(prices, symbol);
    if (priceUsd === null) {
      unpricedSymbols.push(symbol);
      assets.push(Object.freeze({ symbol, amount, priceUsd: null, valueUsd: null }));
      return;
    }
    const valueUsd = multiplyDecimals(amount, String(priceUsd));
    pricedValueUsd = pricedValueUsd === null ? valueUsd : addDecimals(pricedValueUsd, valueUsd);
    assets.push(Object.freeze({ symbol, amount, priceUsd, valueUsd }));
  });
  const valuedAssets = assets.map((asset) => {
    const allocationPercent = asset.valueUsd !== null && pricedValueUsd !== null && compareDecimals(pricedValueUsd, "0") > 0
      ? divideDecimals(multiplyDecimals(asset.valueUsd, "100"), pricedValueUsd, 2)
      : null;
    return Object.freeze({ ...asset, allocationPercent });
  });
  return Object.freeze({
    assets: Object.freeze(valuedAssets),
    pricedValueUsd,
    isComplete: assets.length > 0 && unpricedSymbols.length === 0 && invalidSymbols.length === 0,
    unpricedSymbols: Object.freeze(unpricedSymbols),
    invalidSymbols: Object.freeze(invalidSymbols),
  });
}
