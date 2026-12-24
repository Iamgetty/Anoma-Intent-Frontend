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
  return response;
}

export function parseTransferResponse(value) {
  const response = rejectErrorEnvelope("send", requireObject("send", value));
  const senderBalance = requireObject("send.senderBalance", response.senderBalance);
  requireObject("send.senderBalance.balances", senderBalance.balances);
  requireObject("send.tx", response.tx);
  return response;
}

export function parseIntentSubmissionResponse(value) {
  const response = rejectErrorEnvelope("intent", requireObject("intent", value));
  requireObject("intent.intent", response.intent);
  return response;
}
