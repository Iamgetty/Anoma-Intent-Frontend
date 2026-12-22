import { createIntent, normalizeAmount, normalizeAssetId, IntentValidationError } from "./intent";

export function validateTransferInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new IntentValidationError("Transfer input must be an object.", "input");
  }
  const from = typeof input.from === "string" ? input.from.trim() : "";
  const to = typeof input.to === "string" ? input.to.trim() : "";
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
