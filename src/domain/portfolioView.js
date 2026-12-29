import { compareDecimals } from "./decimal";
import { getAsset } from "./assets";

function ownValue(record, field) {
  if (!record || typeof record !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, field);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

function isValidDecimal(value) {
  if (typeof value !== "string" && typeof value !== "number") return false;
  try {
    compareDecimals(value, "0");
    return true;
  } catch {
    return false;
  }
}

function nullableDecimal(value) {
  return isValidDecimal(value) ? value : null;
}

function compareNullableDecimals(left, right, direction = "asc") {
  const safeLeft = nullableDecimal(left);
  const safeRight = nullableDecimal(right);
  if (safeLeft === null && safeRight !== null) return 1;
  if (safeLeft !== null && safeRight === null) return -1;
  if (safeLeft === null && safeRight === null) return 0;
  const comparison = compareDecimals(safeLeft, safeRight);
  return direction === "desc" ? -comparison : comparison;
}

/**
 * Filter and sort portfolio rows without mutating the source array.
 * Invalid decimal values remain visible and sort after valid values.
 */
export function buildPortfolioAssetView(assets, query = "", sortBy = "symbol", hideZeroBalances = false, valuationFilter = "all") {
  const safeAssets = Array.isArray(assets) ? assets : [];
  const normalizedQuery = typeof query === "string" ? query.trim().slice(0, 256).toLowerCase() : "";
  const filtered = safeAssets.filter((asset) => {
    if (!asset || typeof ownValue(asset, "symbol") !== "string") return false;
    const symbol = ownValue(asset, "symbol");
    const amount = ownValue(asset, "amount");
    const priceUsd = ownValue(asset, "priceUsd");
    const valueUsd = ownValue(asset, "valueUsd");
    const assetName = getAsset(symbol)?.name || "";
    const searchableText = `${symbol} ${assetName}`.toLowerCase();
    if (!searchableText.includes(normalizedQuery)) return false;
    const amountValid = isValidDecimal(amount);
    if (hideZeroBalances && amountValid && compareDecimals(amount, "0") === 0) return false;
    const valuationStatus = !amountValid
      ? "invalid"
      : !isValidDecimal(priceUsd) || !isValidDecimal(valueUsd)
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
        comparison = compareNullableDecimals(ownValue(left.asset, "amount"), ownValue(right.asset, "amount"), "desc");
      } else if (sortBy === "value") {
        comparison = compareNullableDecimals(ownValue(left.asset, "valueUsd"), ownValue(right.asset, "valueUsd"), "desc");
      } else if (sortBy === "allocation") {
        comparison = compareNullableDecimals(ownValue(left.asset, "allocationPercent"), ownValue(right.asset, "allocationPercent"), "desc");
      } else if (sortBy === "name") {
        const leftName = getAsset(ownValue(left.asset, "symbol"))?.name || ownValue(left.asset, "symbol");
        const rightName = getAsset(ownValue(right.asset, "symbol"))?.name || ownValue(right.asset, "symbol");
        comparison = leftName.localeCompare(rightName);
      } else {
        comparison = ownValue(left.asset, "symbol").localeCompare(ownValue(right.asset, "symbol"));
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
    if (!isValidDecimal(ownValue(asset, "amount"))) {
      counts.invalid += 1;
    } else if (!isValidDecimal(ownValue(asset, "priceUsd")) || !isValidDecimal(ownValue(asset, "valueUsd"))) {
      counts.unpriced += 1;
    } else {
      counts.priced += 1;
    }
  });
  return Object.freeze(counts);
}
