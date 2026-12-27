import { compareDecimals } from "../domain/decimal";
import { ASSET_SYMBOLS, getAssetPriceDecimal } from "../domain/assets";

/**
 * Runtime guards for the response shapes currently consumed by the wallet UI.
 * These checks are based on existing frontend usage, not a versioned backend schema.
 */

export class ApiContractError extends Error {
  constructor(endpoint, message, payload) {
    super(`Invalid ${endpoint} response: ${message}`);
    this.name = "ApiContractError";
    this.endpoint = endpoint;
    this.payload = payload;
  }
}

function requireObject(endpoint, value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiContractError(endpoint, "expected an object.", value);
  }
  return value;
}

function rejectErrorEnvelope(endpoint, value) {
  if (value && typeof value.error === "string") {
    throw new ApiContractError(endpoint, value.error, value);
  }
  return value;
}

export function parseBalanceResponse(value) {
  const response = rejectErrorEnvelope("balance", requireObject("balance", value));
  requireObject("balance.balances", response.balances);
  return response;
}

export function parseAccountBalanceResponse(expectedUser, value) {
  const response = parseBalanceResponse(value);
  if (typeof expectedUser !== "string" || !expectedUser || response.user !== expectedUser) {
    throw new ApiContractError("balance", "response account does not match the requested account.", response);
  }
  return response;
}

export function parseCollectionResponse(endpoint, value) {
  rejectErrorEnvelope(endpoint, value);
  if (!Array.isArray(value)) {
    throw new ApiContractError(endpoint, "expected an array.", value);
  }
  value.forEach((record, index) => {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new ApiContractError(endpoint, `item at index ${index} must be an object.`, record);
    }
  });
  return value;
}

export function parsePricesResponse(value) {
  const response = rejectErrorEnvelope("prices", requireObject("prices", value));
  const hasValidSupportedQuote = ASSET_SYMBOLS.some(
    (symbol) => getAssetPriceDecimal(response, symbol) !== null
  );
  if (!hasValidSupportedQuote) {
    throw new ApiContractError("prices", "expected at least one valid USD quote for a supported asset.", response);
  }
  return response;
}

export function parseTransferResponse(value) {
  const response = rejectErrorEnvelope("send", requireObject("send", value));
  const senderBalance = requireObject("send.senderBalance", response.senderBalance);
  requireObject("send.senderBalance.balances", senderBalance.balances);
  requireObject("send.tx", response.tx);
  return response;
}

export function parseTransferSubmissionResponse(expectedTransfer, value) {
  const response = parseTransferResponse(value);
  const tx = response.tx;
  let amountMatches = false;
  try {
    amountMatches = Boolean(expectedTransfer)
      && compareDecimals(tx.amount, expectedTransfer.amount) === 0;
  } catch {
    amountMatches = false;
  }
  if (
    !expectedTransfer
    || tx.from !== expectedTransfer.from
    || tx.to !== expectedTransfer.to
    || tx.token !== expectedTransfer.token
    || !amountMatches
  ) {
    throw new ApiContractError("send", "returned transaction does not match the submitted transfer.", response);
  }
  return response;
}

export function parseIntentSubmissionResponse(expectedIntent, value) {
  const response = rejectErrorEnvelope("intent", requireObject("intent", value));
  const returnedIntent = requireObject("intent.intent", response.intent);
  let amountMatches = false;
  try {
    amountMatches = Boolean(expectedIntent)
      && compareDecimals(returnedIntent.amount, expectedIntent.amount) === 0;
  } catch {
    amountMatches = false;
  }
  if (
    !expectedIntent
    || returnedIntent.maker !== expectedIntent.maker
    || returnedIntent.action !== expectedIntent.action
    || returnedIntent.from_asset !== expectedIntent.from_asset
    || returnedIntent.to_asset !== expectedIntent.to_asset
    || !amountMatches
  ) {
    throw new ApiContractError("intent", "returned intent does not match the submitted intent.", response);
  }
  return response;
}
