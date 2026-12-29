import { formatDecimal, parseDecimal } from "./decimal";

/**
 * Pure domain primitives for intent-based execution.
 * These functions validate and normalize user intent; they do not execute trades.
 */

const ASSET_ID_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,19}$/;
const MAX_ASSET_ID_INPUT_LENGTH = 64;
const MAX_INTENT_MAKER_LENGTH = 256;
const MAX_INTENT_ACTION_LENGTH = 16;
const INTENT_ACTIONS = Object.freeze(["swap", "transfer", "bridge", "limit"]);

export class IntentValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.name = "IntentValidationError";
    this.field = field;
  }
}

export function normalizeAssetId(value, field = "asset") {
  if (typeof value !== "string" || value.length > MAX_ASSET_ID_INPUT_LENGTH) {
    throw new IntentValidationError("Asset identifier must be a string.", field);
  }
  const normalized = value.trim().toUpperCase();
  if (!ASSET_ID_PATTERN.test(normalized)) {
    throw new IntentValidationError("Asset identifier must contain 2–20 letters, numbers, dots, underscores or hyphens.", field);
  }
  return normalized;
}


function numberToPlainDecimal(value) {
  const raw = String(value).toLowerCase();
  if (!raw.includes("e")) return raw;
  const [mantissa, exponentText] = raw.split("e");
  const exponent = Number(exponentText);
  const negative = mantissa.startsWith("-");
  const unsigned = negative ? mantissa.slice(1) : mantissa;
  const [integerPart, fractionPart = ""] = unsigned.split(".");
  const digits = integerPart + fractionPart;
  const decimalPosition = integerPart.length + exponent;
  let expanded;
  if (decimalPosition <= 0) {
    expanded = `0.${"0".repeat(-decimalPosition)}${digits}`;
  } else if (decimalPosition >= digits.length) {
    expanded = digits + "0".repeat(decimalPosition - digits.length);
  } else {
    expanded = `${digits.slice(0, decimalPosition)}.${digits.slice(decimalPosition)}`;
  }
  return negative ? `-${expanded}` : expanded;
}

export function normalizeAmount(value, field = "amount") {
  let amount;
  if (typeof value === "string") {
    let normalized;
    try {
      normalized = formatDecimal(parseDecimal(value));
    } catch {
      throw new IntentValidationError("Amount must use plain base-10 decimal notation.", field);
    }
    amount = Number(normalized);
    if (!Number.isFinite(amount) || amount <= 0 ||
        formatDecimal(parseDecimal(numberToPlainDecimal(amount))) !== normalized) {
      throw new IntentValidationError("Amount is outside the safely representable numeric range.", field);
    }
    return amount;
  }
  amount = value;
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    throw new IntentValidationError("Amount must be a finite number greater than zero.", field);
  }
  return amount;
}

function ownValue(record, field) {
  if (!record || typeof record !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, field);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

export function createIntent(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new IntentValidationError("Intent input must be an object.", "input");
  }

  const action = typeof ownValue(input, "action") === "string" && ownValue(input, "action").length <= MAX_INTENT_ACTION_LENGTH
    ? ownValue(input, "action").trim().toLowerCase()
    : "";
  if (!INTENT_ACTIONS.includes(action)) {
    throw new IntentValidationError(`Action must be one of: ${INTENT_ACTIONS.join(", ")}.`, "action");
  }

  const maker = typeof ownValue(input, "maker") === "string" && ownValue(input, "maker").length <= MAX_INTENT_MAKER_LENGTH
    ? ownValue(input, "maker").trim()
    : "";
  if (!maker) {
    throw new IntentValidationError("Maker is required.", "maker");
  }

  const amount = normalizeAmount(ownValue(input, "amount"));
  const fromAsset = normalizeAssetId(ownValue(input, "from_asset"), "from_asset");
  const toAsset = normalizeAssetId(ownValue(input, "to_asset"), "to_asset");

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
