import { getBitcoinTransactionStatus } from "./confirmation";

const TXID = "a".repeat(64);

describe("getBitcoinTransactionStatus", () => {
  test("checks mainnet transaction status and preserves pending state", async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ confirmed: false }),
    });
    const result = await getBitcoinTransactionStatus(TXID, "mainnet", fetchImpl);
    expect(fetchImpl).toHaveBeenCalledWith(
      `https://mempool.space/api/tx/${TXID}/status`,
      expect.objectContaining({ method: "GET" })
    );
    expect(result).toEqual({ state: "pending", blockHeight: null });
  });

  test("checks testnet and returns validated confirmation height", async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ confirmed: true, block_height: 900000 }),
    });
    const result = await getBitcoinTransactionStatus(TXID, "testnet", fetchImpl);
    expect(fetchImpl).toHaveBeenCalledWith(
      `https://mempool.space/testnet/api/tx/${TXID}/status`,
      expect.any(Object)
    );
    expect(result).toEqual({ state: "confirmed", blockHeight: 900000 });
  });

  test("rejects malformed transaction IDs before making a request", async () => {
    const fetchImpl = jest.fn();
    await expect(getBitcoinTransactionStatus("../bad", "mainnet", fetchImpl))
      .rejects.toThrow(/valid Bitcoin transaction ID/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test("does not query unsupported networks", async () => {
    const fetchImpl = jest.fn();
    await expect(getBitcoinTransactionStatus(TXID, "regtest", fetchImpl))
      .rejects.toThrow(/not available for this Bitcoin network/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test("rejects malformed status payloads and invalid block heights", async () => {
    const malformed = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    await expect(getBitcoinTransactionStatus(TXID, "mainnet", malformed))
      .rejects.toThrow(/invalid response/);

    const invalidHeight = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ confirmed: true, block_height: -1 }),
    });
    await expect(getBitcoinTransactionStatus(TXID, "mainnet", invalidHeight))
      .rejects.toThrow(/invalid block height/);
  });

  test("surfaces rate limiting without treating it as an unconfirmed transaction", async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: false, status: 429 });
    await expect(getBitcoinTransactionStatus(TXID, "mainnet", fetchImpl))
      .rejects.toThrow(/rate limit/);
  });
  test("maps an aborted explorer request to a retryable timeout error", async () => {
    const timeout = new Error("request aborted");
    timeout.name = "AbortError";
    const fetchImpl = jest.fn().mockRejectedValue(timeout);
    await expect(getBitcoinTransactionStatus(TXID, "mainnet", fetchImpl))
      .rejects.toThrow(/timed out/);
  });

  test("does not treat generic explorer failures as pending transactions", async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: false, status: 503 });
    await expect(getBitcoinTransactionStatus(TXID, "testnet", fetchImpl))
      .rejects.toThrow(/provider is unavailable/);
  });

});
