const DEFAULT_API_BASE_URL =
  process.env.REACT_APP_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://anoma-intent-backend-production.up.railway.app/api";

export class ApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

export function buildApiUrl(path, query = {}, baseUrl = DEFAULT_API_BASE_URL) {
  const normalizedBase = String(baseUrl || "").replace(/\/+$/, "");
  const normalizedPath = String(path || "").replace(/^\/+/, "");
  if (!normalizedBase || !normalizedPath) {
    throw new TypeError("API base URL and endpoint path are required.");
  }
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null) params.set(key, String(value));
  });
  const queryString = params.toString();
  return `${normalizedBase}/${normalizedPath}${queryString ? `?${queryString}` : ""}`;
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
  const { query, baseUrl, headers, ...requestOptions } = options;
  const response = await fetch(buildApiUrl(path, query, baseUrl), {
    ...requestOptions,
    headers: {
      ...(requestOptions.body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
  });
  const payload = await readResponse(response);
  if (!response.ok) {
    const message = payload && typeof payload.error === "string"
      ? payload.error
      : `API request failed with status ${response.status}.`;
    throw new ApiError(message, response.status, payload);
  }
  return payload;
}

export function getBalance(user, options = {}) {
  return requestJson("balance", { ...options, query: { user } });
}

export function getTransactions(options = {}) {
  return requestJson("txs", options);
}

export function getIntents(options = {}) {
  return requestJson("intents", options);
}

export function getPrices(options = {}) {
  return requestJson("prices", options);
}

export function requestFaucet(user, options = {}) {
  return requestJson("faucet", { ...options, query: { user } });
}

export function sendTransaction(transaction, options = {}) {
  return requestJson("send", {
    ...options,
    method: "POST",
    body: JSON.stringify(transaction),
  });
}

export function submitIntent(intent, options = {}) {
  return requestJson("intent", {
    ...options,
    method: "POST",
    body: JSON.stringify(intent),
  });
}
