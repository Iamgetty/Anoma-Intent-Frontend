import { createIntent, normalizeAmount, normalizeAssetId, IntentValidationError } from "./intent";
import { compareDecimals } from "./decimal";

function assertSufficientBalance(amount, asset, balances) {
  if (balances === undefined || balances === null) return;
  if (!balances || typeof balances !== "object" || Array.isArray(balances) ||
      !Object.prototype.hasOwnProperty.call(balances, asset)) {
    throw new IntentValidationError("Available balance data is missing for this asset.", "balance");
  }
  const toPlainDecimal = (value) => typeof value === "number"
    ? value.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 20 })
    : String(value);
  let comparison;
  try {
    comparison = compareDecimals(toPlainDecimal(amount), toPlainDecimal(balances[asset]));
  } catch {
    throw new IntentValidationError("Available balance data is invalid.", "balance");
  }
  if (comparison > 0) {
    throw new IntentValidationError(`Insufficient available ${asset} balance.`, "amount");
  }
}

export function validateTransferInput(input, balances) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new IntentValidationError("Transfer input must be an object.", "input");
  }
  const from = typeof input.from === "string" ? input.from.trim() : "";
  const to = typeof input.to === "string" ? input.to.trim() : "";
  if (!from) throw new IntentValidationError("Sender is required.", "from");
  if (!to) throw new IntentValidationError("Recipient is required.", "to");
  if (from === to) throw new IntentValidationError("Sender and recipient must be different.", "to");
  const token = normalizeAssetId(input.token, "token");
  const amount = normalizeAmount(input.amount);
  assertSufficientBalance(input.amount, token, balances);
  return Object.freeze({ from, to, token, amount });
}

export function validateSwapIntentInput(input, balances) {
  const intent = createIntent({ ...input, action: "swap" });
  assertSufficientBalance(input.amount, intent.from_asset, balances);
  return intent;
}
