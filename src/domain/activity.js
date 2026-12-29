/**
 * Read only own data fields. Accessor-backed fields are ignored so filtering
 * untrusted record-like values cannot execute caller-provided getters.
 */
function ownDataValue(record, field) {
  if (!record || typeof record !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, field);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

/**
 * Restrict the backend's currently global activity feeds to the selected account.
 * Records without an attributable account are omitted rather than shown to everyone.
 */
export function filterAccountTransactions(transactions, accountId) {
  if (!Array.isArray(transactions) || typeof accountId !== "string" || !accountId) return [];
  return transactions.filter((transaction) =>
    transaction && typeof transaction === "object" &&
    (ownDataValue(transaction, "from") === accountId || ownDataValue(transaction, "to") === accountId)
  );
}

export function filterAccountIntents(intents, accountId) {
  if (!Array.isArray(intents) || typeof accountId !== "string" || !accountId) return [];
  return intents.filter((intent) => intent && typeof intent === "object" &&
    ownDataValue(intent, "maker") === accountId);
}
