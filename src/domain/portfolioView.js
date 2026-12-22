import { compareDecimals } from "./decimal";

function compareNullableDecimals(left, right) {
  if (left === null && right !== null) return 1;
  if (left !== null && right === null) return -1;
  if (left === null && right === null) return 0;
  return compareDecimals(left, right);
}

/**
 * Filter and sort the calculated portfolio rows without mutating the source array.
 * Assets without a valid amount/value remain visible and sort after valid rows.
 */
export function buildPortfolioAssetView(assets, query = "", sortBy = "symbol") {
  const safeAssets = Array.isArray(assets) ? assets : [];
  const normalizedQuery = typeof query === "string" ? query.trim().toLowerCase() : "";
  const filtered = safeAssets.filter((asset) =>
    asset && typeof asset.symbol === "string" &&
    asset.symbol.toLowerCase().includes(normalizedQuery)
  );
  return filtered
    .map((asset, index) => ({ asset, index }))
    .sort((left, right) => {
      let comparison = 0;
      if (sortBy === "balance") {
        comparison = compareNullableDecimals(right.asset.amount, left.asset.amount);
      } else if (sortBy === "value") {
        comparison = compareNullableDecimals(right.asset.valueUsd, left.asset.valueUsd);
      } else {
        comparison = left.asset.symbol.localeCompare(right.asset.symbol);
      }
      return comparison || left.index - right.index;
    })
    .map(({ asset }) => asset);
}
