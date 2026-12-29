import { downloadCsv, serializeCsvRows } from "./csv";
import { getActivityStatus, getActivityTimestamp } from "./activityPresentation";
import { buildUnifiedActivity } from "./unifiedActivity";

const CSV_COLUMNS = [
  "record_type", "record_id", "from", "to", "maker",
  "amount", "asset", "status", "transfer_type", "timestamp",
];

function ownValue(record, field) {
  if (!record || typeof record !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, field);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

function csvScalar(value) {
  if (typeof value === "string") return value;
  return typeof value === "number" && Number.isFinite(value) ? value : "";
}

function recordId(record) {
  for (const field of ["id", "hash", "tx_hash", "intent_id"]) {
    const value = csvScalar(ownValue(record, field));
    if (value !== "") return value;
  }
  return "";
}

function transferRow(transaction) {
  return [
    "transfer", recordId(transaction), csvScalar(ownValue(transaction, "from")), csvScalar(ownValue(transaction, "to")), "",
    csvScalar(ownValue(transaction, "amount")), csvScalar(ownValue(transaction, "token")), csvScalar(getActivityStatus(transaction)), csvScalar(ownValue(transaction, "type")),
    getActivityTimestamp(transaction) || "",
  ];
}

function intentRow(intent) {
  const fromAsset = csvScalar(ownValue(intent, "from_asset"));
  const toAsset = csvScalar(ownValue(intent, "to_asset"));
  return [
    "intent", recordId(intent), "", "", csvScalar(ownValue(intent, "maker")), csvScalar(ownValue(intent, "amount")),
    [fromAsset, toAsset].filter(Boolean).join(" -> "),
    csvScalar(getActivityStatus(intent)), "", getActivityTimestamp(intent) || "",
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
