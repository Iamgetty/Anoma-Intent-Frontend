const CSV_COLUMNS = [
  "record_type",
  "record_id",
  "from",
  "to",
  "maker",
  "amount",
  "asset",
  "status",
  "timestamp",
];

function spreadsheetSafe(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  // Prevent spreadsheet formula execution for untrusted text fields.
  return /^[\\s]*[=+\\-@]/.test(text) ? `'${text}` : text;
}

function quoteCsvCell(value) {
  const safe = spreadsheetSafe(value);
  return `"${safe.replace(/"/g, '""')}"`;
}

function recordId(record) {
  return record.id || record.hash || record.tx_hash || record.intent_id || "";
}

/**
 * Serialize the currently visible account activity as RFC-4180-style CSV.
 * The caller is responsible for supplying already account-scoped records.
 */
export function createActivityCsv(transactions = [], intents = []) {
  const rows = [CSV_COLUMNS];
  (Array.isArray(transactions) ? transactions : []).forEach((transaction) => {
    if (!transaction || typeof transaction !== "object") return;
    rows.push([
      "transfer",
      recordId(transaction),
      transaction.from,
      transaction.to,
      "",
      transaction.amount,
      transaction.token,
      transaction.status || transaction.type,
      transaction.time || transaction.created_at,
    ]);
  });
  (Array.isArray(intents) ? intents : []).forEach((intent) => {
    if (!intent || typeof intent !== "object") return;
    rows.push([
      "intent",
      recordId(intent),
      "",
      "",
      intent.maker,
      intent.amount,
      [intent.from_asset, intent.to_asset].filter(Boolean).join(" -> "),
      intent.status,
      intent.time || intent.created_at,
    ]);
  });
  return rows.map((row) => row.map(quoteCsvCell).join(",")).join("\r\n");
}

export function downloadActivityCsv(csv, filename = "wallet-activity.csv") {
  if (typeof document === "undefined" || typeof URL === "undefined" || typeof Blob === "undefined") {
    throw new Error("CSV export is not available in this environment.");
  }
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
