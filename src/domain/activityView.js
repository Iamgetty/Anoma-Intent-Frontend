import { getActivityStatus, getActivityTimestamp } from "./activityPresentation";

function ownValue(record, field) {
  if (!record || typeof record !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, field);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

function timestampOf(record) {
  const value = getActivityTimestamp(record);
  if (!value) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

function dateBoundary(value, endOfDay = false) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const dateOnly = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(dateOnly.getTime()) || dateOnly.toISOString().slice(0, 10) !== value) return null;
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

function statusOf(record) {
  return getActivityStatus(record);
}

export function collectActivityStatuses(transactions, intents) {
  const records = [
    ...(Array.isArray(transactions) ? transactions : []),
    ...(Array.isArray(intents) ? intents : []),
  ];
  return Array.from(new Set(records.map(statusOf).filter(Boolean)))
    .sort((left, right) => left.localeCompare(right));
}


/** Count backend-reported statuses across both activity feeds. */
export function getActivityStatusCounts(transactions, intents) {
  const records = [
    ...(Array.isArray(transactions) ? transactions : []),
    ...(Array.isArray(intents) ? intents : []),
  ];
  const statusCounts = new Map();
  let missing = 0;
  records.forEach((record) => {
    const status = statusOf(record);
    if (status === null) {
      missing += 1;
      return;
    }
    statusCounts.set(status, (statusCounts.get(status) || 0) + 1);
  });
  return { all: records.length, byStatus: Object.fromEntries(statusCounts), missing };
}

function matchesStatus(record, statusFilter) {
  if (statusFilter === "all") return true;
  const status = statusOf(record);
  return statusFilter === "__missing_status__" ? status === null : status === statusFilter;
}

function withinDateRange(record, start, end) {
  if (start === null && end === null) return true;
  const timestamp = timestampOf(record);
  if (timestamp === null) return false;
  return (start === null || timestamp >= start) && (end === null || timestamp <= end);
}

function matchesDirection(record, directionFilter, accountId) {
  if (directionFilter === "all") return true;
  if (typeof accountId !== "string" || !accountId) return false;
  if (directionFilter === "sent") return ownValue(record, "from") === accountId;
  if (directionFilter === "received") return ownValue(record, "to") === accountId;
  return false;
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
  endDate = "",
  statusFilter = "all",
  directionFilter = "all",
  accountId = null
) {
  if (!["all", "transfers", "intents", "timeline"].includes(type)) {
    return { transactions: [], intents: [] };
  }
  if (!["newest", "oldest"].includes(order)) {
    return { transactions: [], intents: [] };
  }
  const safeTransactions = Array.isArray(transactions) ? transactions : [];
  const safeIntents = Array.isArray(intents) ? intents : [];
  const start = dateBoundary(startDate);
  const end = dateBoundary(endDate, true);
  if ((startDate && start === null) || (endDate && end === null) || (start !== null && end !== null && start > end)) {
    return { transactions: [], intents: [] };
  }
  const inRangeTransactions = safeTransactions.filter((record) => withinDateRange(record, start, end) && matchesStatus(record, statusFilter) && matchesDirection(record, directionFilter, accountId));
  const inRangeIntents = directionFilter === "all"
    ? safeIntents.filter((record) => withinDateRange(record, start, end) && matchesStatus(record, statusFilter))
    : [];
  return {
    transactions: type === "intents" ? [] : sortRecords(inRangeTransactions, order),
    intents: type === "transfers" ? [] : sortRecords(inRangeIntents, order),
  };
}
