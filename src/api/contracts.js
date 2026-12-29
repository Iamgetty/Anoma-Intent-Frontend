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

function ownValue(record, field) {
  if (!record || typeof record !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, field);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

function requireObject(endpoint, value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiContractError(endpoint, "expected an object.", value);
  }
  return value;
}

function rejectErrorEnvelope(endpoint, value) {
  const errorMessage = ownValue(value, "error");
  if (typeof errorMessage === "string") {
    throw new ApiContractError(endpoint, errorMessage, value);
  }
  return value;
}

export function parseBalanceResponse(value) {
  const response = rejectErrorEnvelope("balance", requireObject("balance", value));
  requireObject("balance.balances", ownValue(response, "balances"));
  return response;
}

export function parseAccountBalanceResponse(expectedUser, value) {
  const response = parseBalanceResponse(value);
  if (typeof expectedUser !== "string" || !expectedUser || ownValue(response, "user") !== expectedUser) {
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
  const senderBalance = requireObject("send.senderBalance", ownValue(response, "senderBalance"));
  requireObject("send.senderBalance.balances", ownValue(senderBalance, "balances"));
  requireObject("send.tx", ownValue(response, "tx"));
  return response;
}

export function parseTransferSubmissionResponse(expectedTransfer, value) {
  const response = parseTransferResponse(value);
  const tx = ownValue(response, "tx");
  const expectedFrom = ownValue(expectedTransfer, "from");
  const senderBalanceUser = ownValue(ownValue(response, "senderBalance"), "user");
  if (senderBalanceUser !== undefined && senderBalanceUser !== expectedFrom) {
    throw new ApiContractError("send", "returned sender balance does not match the submitted sender.", response);
  }
  const expectedTo = ownValue(expectedTransfer, "to");
  const expectedToken = ownValue(expectedTransfer, "token");
  const expectedAmount = ownValue(expectedTransfer, "amount");
  const transactionId = ownValue(tx, "id");
  let amountMatches = false;
  try {
    amountMatches = Boolean(expectedTransfer)
      && compareDecimals(ownValue(tx, "amount"), expectedAmount) === 0;
  } catch {
    amountMatches = false;
  }
  if (
    !expectedTransfer
    || typeof transactionId !== "string" || !transactionId.trim()
    || typeof expectedFrom !== "string" || typeof expectedTo !== "string" || typeof expectedToken !== "string"
    || ownValue(tx, "from") !== expectedFrom
    || ownValue(tx, "to") !== expectedTo
    || ownValue(tx, "token") !== expectedToken
    || !amountMatches
  ) {
    throw new ApiContractError("send", "returned transaction does not match the submitted transfer.", response);
  }
  return response;
}

export function parseIntentSubmissionResponse(expectedIntent, value) {
  const response = rejectErrorEnvelope("intent", requireObject("intent", value));
  const returnedIntent = requireObject("intent.intent", ownValue(response, "intent"));
  const expectedMaker = ownValue(expectedIntent, "maker");
  const expectedAction = ownValue(expectedIntent, "action");
  const expectedFromAsset = ownValue(expectedIntent, "from_asset");
  const expectedToAsset = ownValue(expectedIntent, "to_asset");
  const expectedAmount = ownValue(expectedIntent, "amount");
  const intentId = ownValue(returnedIntent, "id");
  const alternateIntentId = ownValue(returnedIntent, "intent_id");
  const hasStableIntentId = [intentId, alternateIntentId].some(
    (candidate) => typeof candidate === "string" && candidate.trim()
  );
  let amountMatches = false;
  try {
    amountMatches = Boolean(expectedIntent)
      && compareDecimals(ownValue(returnedIntent, "amount"), expectedAmount) === 0;
  } catch {
    amountMatches = false;
  }
  if (
    !expectedIntent
    || !hasStableIntentId
    || typeof expectedMaker !== "string" || typeof expectedAction !== "string"
    || typeof expectedFromAsset !== "string" || typeof expectedToAsset !== "string"
    || ownValue(returnedIntent, "maker") !== expectedMaker
    || ownValue(returnedIntent, "action") !== expectedAction
    || ownValue(returnedIntent, "from_asset") !== expectedFromAsset
    || ownValue(returnedIntent, "to_asset") !== expectedToAsset
    || !amountMatches
  ) {
    throw new ApiContractError("intent", "returned intent does not match the submitted intent.", response);
  }
  return response;
}
