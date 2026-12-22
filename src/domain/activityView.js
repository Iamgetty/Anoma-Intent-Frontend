function timestampOf(record) {
  const value = record && (record.time || record.ts || record.created_at);
  if (typeof value !== "string" || !value.trim()) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

function dateBoundary(value, endOfDay = false) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const timestamp = Date.parse(value + (endOfDay ? "T23:59:59.999" : "T00:00:00"));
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

function withinDateRange(record, start, end) {
  if (start === null && end === null) return true;
  const timestamp = timestampOf(record);
  if (timestamp === null) return false;
  return (start === null || timestamp >= start) && (end === null || timestamp <= end);
}

/**
 * Apply activity type, date range and chronological controls without mutating API data.
 * Date bounds are inclusive. Undated records remain visible only when no date bound is set.
 */
export function buildActivityView(
  transactions,
  intents,
  type = "all",
  order = "newest",
  startDate = "",
  endDate = ""
) {
  const safeTransactions = Array.isArray(transactions) ? transactions : [];
  const safeIntents = Array.isArray(intents) ? intents : [];
  const start = dateBoundary(startDate);
  const end = dateBoundary(endDate, true);
  if ((startDate && start === null) || (endDate && end === null) || (start !== null && end !== null && start > end)) {
    return { transactions: [], intents: [] };
  }
  const inRangeTransactions = safeTransactions.filter((record) => withinDateRange(record, start, end));
  const inRangeIntents = safeIntents.filter((record) => withinDateRange(record, start, end));
  return {
    transactions: type === "intents" ? [] : sortRecords(inRangeTransactions, order),
    intents: type === "transfers" ? [] : sortRecords(inRangeIntents, order),
  };
}
