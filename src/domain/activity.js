/**
 * Restrict the backend's currently global activity feeds to the selected demo account.
 * Records without an attributable account are omitted rather than shown to everyone.
 */
export function filterAccountTransactions(transactions, accountId) {
  if (!Array.isArray(transactions) || typeof accountId !== "string" || !accountId) return [];
  return transactions.filter((transaction) =>
    transaction &&
    (transaction.from === accountId || transaction.to === accountId)
  );
}

export function filterAccountIntents(intents, accountId) {
  if (!Array.isArray(intents) || typeof accountId !== "string" || !accountId) return [];
  return intents.filter((intent) => intent && intent.maker === accountId);
}
