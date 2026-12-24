import { downloadCsv, serializeCsvRows } from "./csv";
import { getActivityTimestamp } from "./activityPresentation";
import { buildUnifiedActivity } from "./unifiedActivity";

const CSV_COLUMNS = [
  "record_type", "record_id", "from", "to", "maker",
  "amount", "asset", "status", "transfer_type", "timestamp",
];

function recordId(record) {
  return record.id || record.hash || record.tx_hash || record.intent_id || "";
}

function transferRow(transaction) {
  return [
    "transfer", recordId(transaction), transaction.from, transaction.to, "",
    transaction.amount, transaction.token, transaction.status, transaction.type,
    getActivityTimestamp(transaction),
  ];
}

function intentRow(intent) {
  return [
    "intent", recordId(intent), "", "", intent.maker, intent.amount,
    [intent.from_asset, intent.to_asset].filter(Boolean).join(" -> "),
    intent.status, "", getActivityTimestamp(intent),
  ];
}

/**
 * Serialize already account-scoped activity as CSV.
 * The caller is responsible for supplying already filtered records.
 */
export function createActivityCsv(transactions = [], intents = []) {
  const rows = [CSV_COLUMNS];
  (Array.isArray(transactions) ? transactions : []).forEach((transaction) => {
    if (transaction && typeof transaction === "object") rows.push(transferRow(transaction));
  });
  (Array.isArray(intents) ? intents : []).forEach((intent) => {
    if (intent && typeof intent === "object") rows.push(intentRow(intent));
  });
  return serializeCsvRows(rows);
}

/** Export a combined transfer/intent timeline in the same order shown in the UI. */
export function createUnifiedActivityCsv(transactions = [], intents = [], order = "newest") {
  const rows = [CSV_COLUMNS];
  buildUnifiedActivity(transactions, intents, order).forEach((item) => {
    rows.push(item.kind === "transfer" ? transferRow(item.record) : intentRow(item.record));
  });
  return serializeCsvRows(rows);
}

export function downloadActivityCsv(csv, filename = "wallet-activity.csv") {
  return downloadCsv(csv, filename);
}
