import { compareDecimals } from "./decimal";
import { createIntent, normalizeAmount, normalizeAssetId, IntentValidationError } from "./intent";

function ownDataValue(record, field) {
  if (!record || typeof record !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, field);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

export function validateTransferInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new IntentValidationError("Transfer input must be an object.", "input");
  }
  const fromValue = ownDataValue(input, "from");
  const toValue = ownDataValue(input, "to");
  const from = typeof fromValue === "string" && fromValue.length <= 256 ? fromValue.trim() : "";
  const to = typeof toValue === "string" && toValue.length <= 256 ? toValue.trim() : "";
  if (!from) throw new IntentValidationError("Sender is required.", "from");
  if (!to) throw new IntentValidationError("Recipient is required.", "to");
  if (from === to) throw new IntentValidationError("Sender and recipient must be different.", "to");
  return Object.freeze({
    from,
    to,
    token: normalizeAssetId(ownDataValue(input, "token"), "token"),
    amount: normalizeAmount(ownDataValue(input, "amount")),
  });
}

export function validateSwapIntentInput(input) {
  return createIntent({
    maker: ownDataValue(input, "maker"),
    action: "swap",
    amount: ownDataValue(input, "amount"),
    from_asset: ownDataValue(input, "from_asset"),
    to_asset: ownDataValue(input, "to_asset"),
  });
}

/**
 * Local UX preflight only. The backend remains authoritative for spendability,
 * reservations, fees and concurrent balance changes.
 */
export function validateSufficientBalance(transfer, walletBalance, balanceError = null) {
  if (balanceError) {
    throw new IntentValidationError("Current balance cannot be verified. Refresh before sending.", "balance");
  }
  const balances = ownDataValue(walletBalance, "balances");
  if (!walletBalance || typeof walletBalance !== "object" || Array.isArray(walletBalance) ||
      !balances || typeof balances !== "object" || Array.isArray(balances)) {
    throw new IntentValidationError("Current balance cannot be verified. Refresh before sending.", "balance");
  }
  if (!transfer || typeof transfer !== "object" ||
      !Object.prototype.hasOwnProperty.call(transfer, "token") ||
      !Object.prototype.hasOwnProperty.call(transfer, "amount") ||
      ownDataValue(transfer, "token") === undefined || ownDataValue(transfer, "amount") === undefined) {
    throw new IntentValidationError("Transfer is invalid.");
  }
  const token = ownDataValue(transfer, "token");
  const amount = ownDataValue(transfer, "amount");
  if (typeof token !== "string" || !token.trim()) {
    throw new IntentValidationError("Transfer is invalid.");
  }
  try {
    if (compareDecimals(amount, "0") <= 0) {
      throw new IntentValidationError("Transfer amount must be greater than zero.", "amount");
    }
  } catch (error) {
    if (error instanceof IntentValidationError) throw error;
    throw new IntentValidationError("Transfer is invalid.");
  }
  const rawAvailable = ownDataValue(balances, token);
  const available = rawAvailable === undefined ? "0" : rawAvailable;
  try {
    if (compareDecimals(amount, available) > 0) {
      throw new IntentValidationError(
        `Insufficient ${token} balance. Available: ${available} ${token}.`,
        "amount"
      );
    }
  } catch (error) {
    if (error instanceof IntentValidationError) throw error;
    throw new IntentValidationError("Current balance cannot be verified. Refresh before sending.", "balance");
  }
  return true;
}
