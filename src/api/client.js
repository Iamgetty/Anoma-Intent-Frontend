import {
  parseAccountBalanceResponse,
  parseCollectionResponse,
  parseIntentSubmissionResponse,
  parsePricesResponse,
  parseTransferSubmissionResponse,
} from "./contracts";

const DEFAULT_API_BASE_URL =
  process.env.REACT_APP_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "";
const DEFAULT_TIMEOUT_MS = 15000;

export class ApiError extends Error {
  constructor(message, status, payload, cause, { retryable = false, retryAfterMs = null, requestId = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
    this.requestId = requestId;
    if (cause !== undefined) this.cause = cause;
  }
}

export class ApiNetworkError extends ApiError {
  constructor(cause) {
    super("Unable to reach the API. Check your connection and try again.", null, null, cause, { retryable: true });
    this.name = "ApiNetworkError";
  }
}

export class ApiTimeoutError extends ApiNetworkError {
  constructor(timeoutMs, cause) {
    super(cause);
    this.name = "ApiTimeoutError";
    this.timeoutMs = timeoutMs;
    this.message = `The API request timed out after ${timeoutMs} ms.`;
  }
}

export function buildApiUrl(path, query = {}, baseUrl = DEFAULT_API_BASE_URL) {
  const normalizedBase = String(baseUrl || "").replace(/\/+$/, "");
  const normalizedPath = String(path || "").replace(/^\/+/, "");
  if (!normalizedBase || !normalizedPath) throw new TypeError("API base URL and endpoint path are required.");
  const hasUnsafePathSegment = normalizedPath.split("/").some((segment) => {
    let decodedSegment;
    try {
      decodedSegment = decodeURIComponent(segment);
    } catch {
      return true;
    }
    return decodedSegment === "." || decodedSegment === ".." ||
      decodedSegment.includes("/") || decodedSegment.includes("\\\\");
  });
  if (/[\\\\?#\\u0000-\\u001f]/.test(normalizedPath) || hasUnsafePathSegment) {
    throw new TypeError("API endpoint path must not contain traversal segments, encoded separators, query strings, fragments or control characters.");
  }
  let parsedBase;
  try {
    parsedBase = new URL(normalizedBase);
  } catch {
    throw new TypeError("API base URL must be a valid absolute HTTP(S) URL.");
  }
  if (!["http:", "https:"].includes(parsedBase.protocol)) {
    throw new TypeError("API base URL must use HTTP or HTTPS.");
  }
  const isLocalDevelopmentHost = parsedBase.hostname === "localhost"
    || parsedBase.hostname.endsWith(".localhost")
    || parsedBase.hostname === "127.0.0.1"
    || parsedBase.hostname === "[::1]";
  if (parsedBase.protocol === "http:" && !isLocalDevelopmentHost) {
    throw new TypeError("API base URL must use HTTPS except for local development.");
  }
  if (parsedBase.username || parsedBase.password) {
    throw new TypeError("API base URL must not contain embedded credentials.");
  }
  if (parsedBase.search || parsedBase.hash) {
    throw new TypeError("API base URL must not contain a query string or fragment.");
  }
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null) params.set(key, String(value));
  });
  const queryString = params.toString();
  return `${normalizedBase}/${normalizedPath}${queryString ? `?${queryString}` : ""}`;
}

function parseRetryAfter(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    const milliseconds = seconds * 1000;
    return Number.isFinite(milliseconds) ? Math.round(milliseconds) : null;
  }
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? Math.max(0, timestamp - Date.now()) : null;
}

async function readResponse(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("The API returned invalid JSON.", response.status, text);
  }
}

export async function requestJson(path, options = {}) {
  const {
    query, baseUrl, headers, signal: externalSignal,
    timeoutMs = DEFAULT_TIMEOUT_MS, ...requestOptions
  } = options;
  const controller = new AbortController();
  let timedOut = false;
  let timeoutId;
  const abortFromCaller = () => controller.abort(externalSignal.reason);
  const url = buildApiUrl(path, query, baseUrl);
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort(externalSignal.reason);
    else externalSignal.addEventListener("abort", abortFromCaller, { once: true });
  }
  if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
    timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
  }

  try {
    if (externalSignal && externalSignal.aborted) {
      const abortError = new Error("The operation was aborted.");
      abortError.name = "AbortError";
      throw abortError;
    }
    const response = await fetch(url, {
      ...requestOptions,
      signal: controller.signal,
      headers: {
        ...(requestOptions.body ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
    });
    if (controller.signal.aborted) {
      const abortError = new Error("The operation was aborted.");
      abortError.name = "AbortError";
      throw abortError;
    }
    const payload = await readResponse(response);
    if (controller.signal.aborted) {
      const abortError = new Error("The operation was aborted.");
      abortError.name = "AbortError";
      throw abortError;
    }
    if (!response.ok) {
      const message = payload && typeof payload.error === "string"
        ? payload.error
        : `API request failed with status ${response.status}.`;
      const retryable = response.status === 408 || response.status === 425 || response.status === 429 || response.status >= 500;
      const responseHeaders = response.headers && typeof response.headers.get === "function" ? response.headers : null;
      const retryAfterMs = parseRetryAfter(responseHeaders ? responseHeaders.get("Retry-After") : null);
      const requestId = responseHeaders ? responseHeaders.get("X-Request-ID") : null;
      throw new ApiError(message, response.status, payload, undefined, { retryable, retryAfterMs, requestId });
    }
    return payload;
  } catch (error) {
    if (timedOut) throw new ApiTimeoutError(timeoutMs, error);
    if (externalSignal && externalSignal.aborted) {
      if (error && error.name === "AbortError") throw error;
      const abortError = new Error("The operation was aborted.");
      abortError.name = "AbortError";
      throw abortError;
    }
    if (error instanceof ApiError) throw error;
    if (error && error.name === "AbortError") throw error;
    throw new ApiNetworkError(error);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    if (externalSignal) externalSignal.removeEventListener("abort", abortFromCaller);
  }
}

export function getBalance(user, options = {}) {
  return requestJson("balance", { ...options, query: { user } }).then((data) => parseAccountBalanceResponse(user, data));
}
export function getTransactions(options = {}) { return requestJson("txs", options).then((data) => parseCollectionResponse("transactions", data)); }
export function getIntents(options = {}) { return requestJson("intents", options).then((data) => parseCollectionResponse("intents", data)); }
export function getPrices(options = {}) { return requestJson("prices", options).then(parsePricesResponse); }
export function sendTransaction(transaction, options = {}) {
  return requestJson("send", { ...options, method: "POST", body: JSON.stringify(transaction) })
    .then((data) => parseTransferSubmissionResponse(transaction, data));
}
export function submitIntent(intent, options = {}) {
  return requestJson("intent", { ...options, method: "POST", body: JSON.stringify(intent) }).then((data) => parseIntentSubmissionResponse(intent, data));
}
