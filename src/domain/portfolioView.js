import { compareDecimals } from "./decimal";
import { getAsset } from "./assets";

function compareNullableDecimals(left, right, direction = "asc") {
  if (left === null && right !== null) return 1;
  if (left !== null && right === null) return -1;
  if (left === null && right === null) return 0;
  const comparison = compareDecimals(left, right);
  return direction === "desc" ? -comparison : comparison;
}

/**
 * Filter and sort the calculated portfolio rows without mutating the source array.
 * Assets without a valid amount/value remain visible and sort after valid rows.
 */
export function buildPortfolioAssetView(assets, query = "", sortBy = "symbol", hideZeroBalances = false, valuationFilter = "all") {
  const safeAssets = Array.isArray(assets) ? assets : [];
  const normalizedQuery = typeof query === "string" ? query.trim().toLowerCase() : "";
  const filtered = safeAssets.filter((asset) => {
    if (!asset || typeof asset.symbol !== "string") return false;
    const assetName = getAsset(asset.symbol)?.name || "";
    const searchableText = `${asset.symbol} ${assetName}`.toLowerCase();
    if (!searchableText.includes(normalizedQuery)) return false;
    if (hideZeroBalances && asset.amount !== null && compareDecimals(asset.amount, "0") === 0) return false;
    const valuationStatus = asset.amount === null
      ? "invalid"
      : asset.priceUsd === null || asset.valueUsd === null
        ? "unpriced"
        : "priced";
    if (valuationFilter !== "all" && valuationStatus !== valuationFilter) return false;
    return true;
  });
  return filtered
    .map((asset, index) => ({ asset, index }))
    .sort((left, right) => {
      let comparison = 0;
      if (sortBy === "balance") {
        comparison = compareNullableDecimals(left.asset.amount, right.asset.amount, "desc");
      } else if (sortBy === "value") {
        comparison = compareNullableDecimals(left.asset.valueUsd, right.asset.valueUsd, "desc");
      } else if (sortBy === "allocation") {
        comparison = compareNullableDecimals(left.asset.allocationPercent ?? null, right.asset.allocationPercent ?? null, "desc");
      } else if (sortBy === "name") {
        const leftName = getAsset(left.asset.symbol)?.name || left.asset.symbol;
        const rightName = getAsset(right.asset.symbol)?.name || right.asset.symbol;
        comparison = leftName.localeCompare(rightName);
      } else {
        comparison = left.asset.symbol.localeCompare(right.asset.symbol);
      }
      return comparison || left.index - right.index;
    })
    .map(({ asset }) => asset);
}

/** Count each valuation state for a portfolio without changing the supplied rows. */
export function getPortfolioStatusCounts(assets) {
  const counts = { all: 0, priced: 0, unpriced: 0, invalid: 0 };
  (Array.isArray(assets) ? assets : []).forEach((asset) => {
    if (!asset || typeof asset !== "object") return;
    counts.all += 1;
    if (asset.amount === null) {
      counts.invalid += 1;
    } else if (asset.priceUsd === null || asset.valueUsd === null) {
      counts.unpriced += 1;
    } else {
      counts.priced += 1;
    }
  });
  return Object.freeze(counts);
}
