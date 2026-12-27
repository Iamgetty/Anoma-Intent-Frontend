import { getActivityTimestamp } from "./activityPresentation";

function timestampOf(record) {
  const value = getActivityTimestamp(record);
  return value ? Date.parse(value) : null;
}

/**
 * Merge transfers and intents into one chronological feed.
 * Equal timestamps retain source order (transfers first); undated rows remain last.
 */
export function buildUnifiedActivity(transactions, intents, order = "newest") {
  if (!["newest", "oldest"].includes(order)) return [];
  const items = [];
  (Array.isArray(transactions) ? transactions : []).forEach((record, index) => {
    if (record && typeof record === "object") {
      items.push({ kind: "transfer", record, timestamp: timestampOf(record) });
    }
  });
  (Array.isArray(intents) ? intents : []).forEach((record, index) => {
    if (record && typeof record === "object") {
      items.push({ kind: "intent", record, timestamp: timestampOf(record) });
    }
  });
  return items
    .map((item, index) => ({ ...item, stableIndex: index }))
    .sort((left, right) => {
      if (left.timestamp === null && right.timestamp !== null) return 1;
      if (left.timestamp !== null && right.timestamp === null) return -1;
      if (left.timestamp !== right.timestamp) {
        return order === "oldest"
          ? left.timestamp - right.timestamp
          : right.timestamp - left.timestamp;
      }
      return left.stableIndex - right.stableIndex;
    })
    .map(({ stableIndex, ...item }) => item);
}
