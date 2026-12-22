import { downloadCsv, serializeCsvRows } from "./csv";
import { getActivityTimestamp } from "./activityPresentation";

const CSV_COLUMNS = [
  "record_type", "record_id", "from", "to", "maker",
  "amount", "asset", "status", "timestamp",
];

function recordId(record) {
  return record.id || record.hash || record.tx_hash || record.intent_id || "";
}

/**
 * Serialize already account-scoped activity as CSV.
 * The caller is responsible for supplying already filtered records.
 */
export function createActivityCsv(transactions = [], intents = []) {
  const rows = [CSV_COLUMNS];
  (Array.isArray(transactions) ? transactions : []).forEach((transaction) => {
    if (!transaction || typeof transaction !== "object") return;
    rows.push([
      "transfer", recordId(transaction), transaction.from, transaction.to, "",
      transaction.amount, transaction.token, transaction.status || transaction.type,
      getActivityTimestamp(transaction),
    ]);
  });
  (Array.isArray(intents) ? intents : []).forEach((intent) => {
    if (!intent || typeof intent !== "object") return;
    rows.push([
      "intent", recordId(intent), "", "", intent.maker, intent.amount,
      [intent.from_asset, intent.to_asset].filter(Boolean).join(" -> "),
      intent.status, getActivityTimestamp(intent),
    ]);
  });
  return serializeCsvRows(rows);
}

export function downloadActivityCsv(csv, filename = "wallet-activity.csv") {
  return downloadCsv(csv, filename);
}
