const STATUS_API_BASES = Object.freeze({
  mainnet: "https://mempool.space/api",
  testnet: "https://mempool.space/testnet/api",
});

export async function getBitcoinTransactionStatus(txid, network, fetchImpl = fetch) {
  if (typeof txid !== "string" || !/^[0-9a-f]{64}$/i.test(txid)) {
    throw new Error("A valid Bitcoin transaction ID is required.");
  }
  const baseUrl = STATUS_API_BASES[network];
  if (!baseUrl) {
    throw new Error("Confirmation lookup is not available for this Bitcoin network.");
  }
  if (typeof fetchImpl !== "function") {
    throw new Error("Bitcoin confirmation lookup is unavailable in this browser.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetchImpl(`${baseUrl}/tx/${txid}/status`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response || response.ok !== true) {
      throw new Error(response && response.status === 429
        ? "Bitcoin explorer rate limit reached. Try again later."
        : "Bitcoin confirmation provider is unavailable.");
    }
    const payload = await response.json();
    if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
        typeof payload.confirmed !== "boolean") {
      throw new Error("Bitcoin confirmation provider returned an invalid response.");
    }
    const blockHeight = payload.block_height;
    if (payload.confirmed && blockHeight !== undefined &&
        (!Number.isSafeInteger(blockHeight) || blockHeight < 1)) {
      throw new Error("Bitcoin confirmation provider returned an invalid block height.");
    }
    return Object.freeze({
      state: payload.confirmed ? "confirmed" : "pending",
      blockHeight: payload.confirmed && Number.isSafeInteger(blockHeight) ? blockHeight : null,
    });
  } catch (error) {
    if (error && error.name === "AbortError") {
      throw new Error("Bitcoin confirmation lookup timed out. Try again.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
