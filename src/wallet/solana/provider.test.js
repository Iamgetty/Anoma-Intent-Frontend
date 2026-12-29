import {
  connectSolanaWallet,
  decodeBase58,
  disconnectSolanaWallet,
  formatLamports,
  getSolanaSignatureStatus,
  normalizeSolanaAddress,
  readSolanaBalance,
  sendSolanaTransaction,
} from "./provider";

const ADDRESS = "11111111111111111111111111111111";
const SIGNATURE = "1".repeat(64);

describe("Solana wallet adapter", () => {
  test("validates base58 public keys as 32-byte values", () => {
    expect(normalizeSolanaAddress(ADDRESS)).toBe(ADDRESS);
    expect(decodeBase58(ADDRESS).byteLength).toBe(32);
    expect(() => normalizeSolanaAddress("not-a-public-key")).toThrow(/invalid Solana/);
  });

  test("connects through an injected wallet and returns its public key", async () => {
    const publicKey = { toBase58: () => ADDRESS };
    const provider = { connect: jest.fn().mockResolvedValue({ publicKey }) };
    await expect(connectSolanaWallet(provider)).resolves.toEqual({ address: ADDRESS, publicKey });
    expect(provider.connect).toHaveBeenCalledWith({ onlyIfTrusted: false });
  });

  test("preserves wallet connection rejection", async () => {
    const provider = { connect: jest.fn().mockRejectedValue(Object.assign(new Error("Rejected"), { code: 4001 })) };
    await expect(connectSolanaWallet(provider)).rejects.toMatchObject({ code: 4001 });
  });

  test("supports request-based connect providers", async () => {
    const provider = { request: jest.fn().mockResolvedValue({ publicKey: ADDRESS }) };
    await expect(connectSolanaWallet(provider)).resolves.toMatchObject({ address: ADDRESS });
    expect(provider.request).toHaveBeenCalledWith({ method: "connect" });
  });

  test("formats lamports exactly without floating-point arithmetic", () => {
    expect(formatLamports("1000000000")).toBe("1");
    expect(formatLamports("1234500000")).toBe("1.2345");
    expect(formatLamports("1")).toBe("0.000000001");
    expect(formatLamports("0")).toBe("0");
  });

  test("reads balances through the explicitly configured RPC connection", async () => {
    const publicKey = { toBase58: () => ADDRESS };
    const connection = { getBalance: jest.fn().mockResolvedValue(1234500000) };
    await expect(readSolanaBalance(connection, publicKey)).resolves.toMatchObject({
      address: ADDRESS, lamports: "1234500000", sol: "1.2345", commitment: "confirmed",
    });
    expect(connection.getBalance).toHaveBeenCalledWith(publicKey, "confirmed");
  });

  test("rejects imprecise RPC balance numbers", async () => {
    const connection = { getBalance: jest.fn().mockResolvedValue(Number.MAX_SAFE_INTEGER + 1) };
    await expect(readSolanaBalance(connection, { toBase58: () => ADDRESS }))
      .rejects.toMatchObject({ code: "INVALID_BALANCE" });
  });

  test("delegates transaction signing to the connected wallet", async () => {
    const transaction = { message: "prepared transaction" };
    const provider = { signAndSendTransaction: jest.fn().mockResolvedValue({ signature: SIGNATURE }) };
    await expect(sendSolanaTransaction(provider, transaction, { minContextSlot: 1 }))
      .resolves.toEqual({ signature: SIGNATURE });
    expect(provider.signAndSendTransaction).toHaveBeenCalledWith(transaction, { minContextSlot: 1 });
  });

  test("does not fabricate transaction confirmation when RPC has no status", async () => {
    const connection = { getSignatureStatuses: jest.fn().mockResolvedValue({ value: [null] }) };
    await expect(getSolanaSignatureStatus(connection, SIGNATURE)).resolves.toMatchObject({ state: "pending", status: null });
  });

  test("distinguishes confirmed and failed transaction statuses", async () => {
    const connection = { getSignatureStatuses: jest.fn()
      .mockResolvedValueOnce({ value: [{ err: null, confirmationStatus: "finalized" }] })
      .mockResolvedValueOnce({ value: [{ err: { InstructionError: [0, "Custom"] }, confirmationStatus: "confirmed" }] }) };
    await expect(getSolanaSignatureStatus(connection, SIGNATURE)).resolves.toMatchObject({ state: "confirmed" });
    await expect(getSolanaSignatureStatus(connection, SIGNATURE)).resolves.toMatchObject({ state: "failed" });
  });

  test("disconnects only through the provider's explicit disconnect method", async () => {
    const provider = { disconnect: jest.fn().mockResolvedValue(undefined) };
    await disconnectSolanaWallet(provider);
    expect(provider.disconnect).toHaveBeenCalledTimes(1);
  });
});
