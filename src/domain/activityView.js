function timestampOf(record) {
  const value = record && (record.time || record.ts || record.created_at);
  if (typeof value !== "string" || !value.trim()) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

function sortRecords(records, direction) {
  return records
    .map((record, index) => ({ record, index, timestamp: timestampOf(record) }))
    .sort((left, right) => {
      if (left.timestamp === null && right.timestamp !== null) return 1;
      if (left.timestamp !== null && right.timestamp === null) return -1;
      if (left.timestamp !== right.timestamp) {
        return direction === "oldest"
          ? left.timestamp - right.timestamp
          : right.timestamp - left.timestamp;
      }
      return left.index - right.index;
    })
    .map(({ record }) => record);
}

/**
 * Apply the activity type and chronological view controls without mutating API data.
 * Invalid timestamps are kept at the end, preserving their original relative order.
 */
export function buildActivityView(transactions, intents, type = "all", order = "newest") {
  const safeTransactions = Array.isArray(transactions) ? transactions : [];
  const safeIntents = Array.isArray(intents) ? intents : [];
  return {
    transactions: type === "intents" ? [] : sortRecords(safeTransactions, order),
    intents: type === "transfers" ? [] : sortRecords(safeIntents, order),
  };
}
