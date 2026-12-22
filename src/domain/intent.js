/**
 * Pure domain primitives for intent-based execution.
 * These functions validate and normalize user intent; they do not execute trades.
 */

const ASSET_ID_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,19}$/;
const INTENT_ACTIONS = Object.freeze(["swap", "transfer", "bridge", "limit"]);

export class IntentValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.name = "IntentValidationError";
    this.field = field;
  }
}

export function normalizeAssetId(value, field = "asset") {
  if (typeof value !== "string") {
    throw new IntentValidationError("Asset identifier must be a string.", field);
  }
  const normalized = value.trim().toUpperCase();
  if (!ASSET_ID_PATTERN.test(normalized)) {
    throw new IntentValidationError("Asset identifier must contain 2–20 letters, numbers, dots, underscores or hyphens.", field);
  }
  return normalized;
}

export function normalizeAmount(value, field = "amount") {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new IntentValidationError("Amount must be a finite number greater than zero.", field);
  }
  return amount;
}

export function createIntent(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new IntentValidationError("Intent input must be an object.", "input");
  }

  const action = typeof input.action === "string" ? input.action.trim().toLowerCase() : "";
  if (!INTENT_ACTIONS.includes(action)) {
    throw new IntentValidationError(`Action must be one of: ${INTENT_ACTIONS.join(", ")}.`, "action");
  }

  const maker = typeof input.maker === "string" ? input.maker.trim() : "";
  if (!maker) {
    throw new IntentValidationError("Maker is required.", "maker");
  }

  const amount = normalizeAmount(input.amount);
  const fromAsset = normalizeAssetId(input.from_asset, "from_asset");
  const toAsset = normalizeAssetId(input.to_asset, "to_asset");

  if (action === "swap" && fromAsset === toAsset) {
    throw new IntentValidationError("A swap must use two different assets.", "to_asset");
  }

  return Object.freeze({
    maker,
    action,
    amount,
    from_asset: fromAsset,
    to_asset: toAsset,
  });
}

export function isIntentValidationError(error) {
  return error instanceof IntentValidationError;
}
