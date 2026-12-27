import { compareDecimals } from "./decimal";
import { createIntent, normalizeAmount, normalizeAssetId, IntentValidationError } from "./intent";

export function validateTransferInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new IntentValidationError("Transfer input must be an object.", "input");
  }
  const from = typeof input.from === "string" && input.from.length <= 256 ? input.from.trim() : "";
  const to = typeof input.to === "string" && input.to.length <= 256 ? input.to.trim() : "";
  if (!from) throw new IntentValidationError("Sender is required.", "from");
  if (!to) throw new IntentValidationError("Recipient is required.", "to");
  if (from === to) throw new IntentValidationError("Sender and recipient must be different.", "to");
  return Object.freeze({
    from,
    to,
    token: normalizeAssetId(input.token, "token"),
    amount: normalizeAmount(input.amount),
  });
}

export function validateSwapIntentInput(input) {
  return createIntent({ ...input, action: "swap" });
}

/**
 * Local UX preflight only. The backend remains authoritative for spendability,
 * reservations, fees and concurrent balance changes.
 */
export function validateSufficientBalance(transfer, walletBalance, balanceError = null) {
  if (balanceError) {
    throw new IntentValidationError("Current balance cannot be verified. Refresh before sending.", "balance");
  }
  if (!walletBalance || typeof walletBalance !== "object" || Array.isArray(walletBalance) ||
      !Object.prototype.hasOwnProperty.call(walletBalance, "balances") ||
      !walletBalance.balances || typeof walletBalance.balances !== "object" || Array.isArray(walletBalance.balances)) {
    throw new IntentValidationError("Current balance cannot be verified. Refresh before sending.", "balance");
  }
  if (!transfer || typeof transfer !== "object" ||
      !Object.prototype.hasOwnProperty.call(transfer, "token") ||
      !Object.prototype.hasOwnProperty.call(transfer, "amount")) {
    throw new IntentValidationError("Transfer is invalid.");
  }
  const available = Object.prototype.hasOwnProperty.call(walletBalance.balances, transfer.token)
    ? walletBalance.balances[transfer.token]
    : "0";
  try {
    if (compareDecimals(transfer.amount, available) > 0) {
      throw new IntentValidationError(
        `Insufficient ${transfer.token} balance. Available: ${available} ${transfer.token}.`,
        "amount"
      );
    }
  } catch (error) {
    if (error instanceof IntentValidationError) throw error;
    throw new IntentValidationError("Current balance cannot be verified. Refresh before sending.", "balance");
  }
  return true;
}
