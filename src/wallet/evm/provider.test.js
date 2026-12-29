import { EVM_CHAINS, getEvmChain } from "./chains";
import { connectEvmWallet, formatNativeAmount, getTransactionReceipt, normalizeEvmAddress, parseNativeAmount, readNativeBalance, sendNativeTransaction } from "./provider";

const ADDRESS = "0x1111111111111111111111111111111111111111";
const RECIPIENT = "0x2222222222222222222222222222222222222222";
const HASH = `0x${"a".repeat(64)}`;
const OTHER_HASH = `0x${"b".repeat(64)}`;

function createProvider(handlers = {}) {
  return {
    request: jest.fn(async ({ method, params }) => {
      if (handlers[method]) return handlers[method](params);
      if (method === "eth_requestAccounts" || method === "eth_accounts") return [ADDRESS];
      if (method === "eth_chainId") return "0x1";
      if (method === "eth_getBalance") return "0x16345785d8a0000";
      if (method === "eth_sendTransaction") return HASH;
      if (method === "eth_getTransactionReceipt") return null;
      throw new Error(`Unexpected method: ${method}`);
    }),
  };
}

describe("EVM chain registry", () => {
  test("contains unique chain IDs and matching hexadecimal IDs", () => {
    const ids = EVM_CHAINS.map((chain) => chain.chainId);
    expect(new Set(ids).size).toBe(ids.length);
    EVM_CHAINS.forEach((chain) => {
      expect(BigInt(chain.chainIdHex)).toBe(BigInt(chain.chainId));
      expect(chain.nativeCurrency.decimals).toBe(18);
    });
  });

  test("resolves supported chain IDs from hexadecimal and decimal inputs", () => {
    expect(getEvmChain("0x1").name).toBe("Ethereum");
    expect(getEvmChain(8453).name).toBe("Base");
    expect(getEvmChain("42161").name).toBe("Arbitrum One");
    expect(getEvmChain("0x999999")).toBeNull();
    expect(getEvmChain("1e3")).toBeNull();
    expect(getEvmChain("0x0")).toBeNull();
  });
});

describe("EIP-1193 EVM wallet adapter", () => {
  test("requests wallet authorization and returns the connected account and chain", async () => {
    const provider = createProvider();
    await expect(connectEvmWallet(provider)).resolves.toMatchObject({
      address: ADDRESS, chain: { chainId: 1, name: "Ethereum" },
    });
    expect(provider.request).toHaveBeenCalledWith({ method: "eth_requestAccounts" });
  });

  test("preserves explicit wallet connection rejection", async () => {
    const provider = createProvider({
      eth_requestAccounts: () => { throw Object.assign(new Error("User rejected"), { code: 4001 }); },
    });
    await expect(connectEvmWallet(provider)).rejects.toMatchObject({ code: 4001 });
  });

  test("rejects unsupported networks instead of silently relabeling them", async () => {
    const provider = createProvider({ eth_chainId: () => "0x999999" });
    await expect(connectEvmWallet(provider)).rejects.toMatchObject({ code: "UNSUPPORTED_CHAIN" });
  });

  test("validates EVM addresses", () => {
    expect(normalizeEvmAddress(ADDRESS)).toBe(ADDRESS);
    expect(() => normalizeEvmAddress("alice")).toThrow(/valid EVM wallet address/);
  });

  test("formats native balances without floating-point arithmetic", () => {
    expect(formatNativeAmount("1000000000000000000")).toBe("1");
    expect(formatNativeAmount("1234500000000000000")).toBe("1.2345");
    expect(formatNativeAmount("1")).toBe("0.000000000000000001");
  });

  test("parses native transaction amounts exactly into base units", () => {
    expect(parseNativeAmount("1.000000000000000001")).toBe(1000000000000000001n);
    expect(parseNativeAmount("0.25", 18)).toBe(250000000000000000n);
    expect(() => parseNativeAmount("0")).toThrow(/greater than zero/);
    expect(() => parseNativeAmount("1e-8")).toThrow(/valid positive decimal/);
    expect(() => parseNativeAmount("1.0000000000000000001")).toThrow(/decimal places/);
  });

  test("reads the live native balance from the connected provider", async () => {
    const provider = createProvider();
    const result = await readNativeBalance(provider, ADDRESS);
    expect(result).toMatchObject({ address: ADDRESS, chain: { chainId: 1 }, balance: "0.1" });
    expect(provider.request).toHaveBeenCalledWith({ method: "eth_getBalance", params: [ADDRESS, "latest"] });
  });

  test("rejects a native balance read if the wallet changes networks mid-request", async () => {
    let calls = 0;
    const provider = createProvider({ eth_chainId: () => (++calls === 1 ? "0x1" : "0x38") });
    await expect(readNativeBalance(provider, ADDRESS)).rejects.toMatchObject({ code: "CHAIN_CHANGED" });
  });

  test("submits a user-authorized native transaction and returns its hash", async () => {
    const provider = createProvider();
    await expect(sendNativeTransaction(provider, { from: ADDRESS, to: RECIPIENT, amount: "0.25" }))
      .resolves.toMatchObject({ hash: HASH, chain: { chainId: 1 } });
    expect(provider.request).toHaveBeenCalledWith({
      method: "eth_sendTransaction",
      params: [{ from: ADDRESS, to: RECIPIENT, value: "0x3782dace9d90000" }],
    });
  });

  test("rejects a transaction if the wallet changes networks before signing", async () => {
    let calls = 0;
    const provider = createProvider({ eth_chainId: () => (++calls === 1 ? "0x1" : "0x38") });
    await expect(sendNativeTransaction(provider, { from: ADDRESS, to: RECIPIENT, amount: "1" }))
      .rejects.toMatchObject({ code: "CHAIN_CHANGED" });
    expect(provider.request).not.toHaveBeenCalledWith(expect.objectContaining({ method: "eth_sendTransaction" }));
  });

  test("blocks transactions from accounts not authorized by the active wallet", async () => {
    const provider = createProvider({ eth_accounts: () => [RECIPIENT] });
    await expect(sendNativeTransaction(provider, { from: ADDRESS, to: RECIPIENT, amount: "1" }))
      .rejects.toMatchObject({ code: "ACCOUNT_NOT_AUTHORIZED" });
  });

  test("rejects self-transfers and invalid recipients before requesting a signature", async () => {
    const provider = createProvider();
    await expect(sendNativeTransaction(provider, { from: ADDRESS, to: ADDRESS, amount: "1" }))
      .rejects.toMatchObject({ code: "SELF_TRANSFER" });
    await expect(sendNativeTransaction(provider, { from: ADDRESS, to: "bob", amount: "1" }))
      .rejects.toMatchObject({ code: "INVALID_ADDRESS" });
    expect(provider.request).not.toHaveBeenCalledWith(expect.objectContaining({ method: "eth_sendTransaction" }));
  });

  test("reads transaction receipts without treating a missing receipt as confirmation", async () => {
    const provider = createProvider();
    await expect(getTransactionReceipt(provider, HASH)).resolves.toBeNull();
    expect(provider.request).toHaveBeenCalledWith({ method: "eth_getTransactionReceipt", params: [HASH] });
  });


  test("accepts only receipts that identify the requested transaction", async () => {
    const provider = createProvider({
      eth_getTransactionReceipt: () => ({ transactionHash: HASH, status: "0x1" }),
    });
    await expect(getTransactionReceipt(provider, HASH)).resolves.toMatchObject({ transactionHash: HASH });
    const mismatched = createProvider({
      eth_getTransactionReceipt: () => ({ transactionHash: OTHER_HASH, status: "0x1" }),
    });
    await expect(getTransactionReceipt(mismatched, HASH)).rejects.toMatchObject({ code: "INVALID_RECEIPT" });
    const missingHash = createProvider({
      eth_getTransactionReceipt: () => ({ status: "0x1" }),
    });
    await expect(getTransactionReceipt(missingHash, HASH)).rejects.toMatchObject({ code: "INVALID_RECEIPT" });
  });

  test("checks transaction receipts only on the transaction's original chain", async () => {
    const provider = createProvider({ eth_chainId: () => "0x38" });
    await expect(getTransactionReceipt(provider, HASH, EVM_CHAINS[0]))
      .rejects.toMatchObject({ code: "CHAIN_CHANGED" });
    expect(provider.request).not.toHaveBeenCalledWith(expect.objectContaining({ method: "eth_getTransactionReceipt" }));
  });



  test("safely handles accessor-backed wallet rejection details", async () => {
    const rejection = {};
    Object.defineProperties(rejection, {
      message: { get() { throw new Error("message getter executed"); } },
      code: { get() { throw new Error("code getter executed"); } },
    });
    const provider = createProvider({
      eth_requestAccounts: () => { throw rejection; },
    });
    await expect(connectEvmWallet(provider)).rejects.toMatchObject({
      code: "CONNECTION_FAILED",
      message: "Wallet connection was rejected.",
    });
  });



  test("rejects stale account authorization after balance and send preflight", async () => {
    let balanceAccountRead = 0;
    const changingBalanceProvider = createProvider({
      eth_accounts: () => {
        balanceAccountRead += 1;
        return balanceAccountRead === 1 ? [ADDRESS] : [RECIPIENT];
      },
    });
    await expect(readNativeBalance(changingBalanceProvider, ADDRESS))
      .rejects.toMatchObject({ code: "ACCOUNT_NOT_AUTHORIZED" });

    let sendAccountRead = 0;
    const changingSendProvider = createProvider({
      eth_accounts: () => {
        sendAccountRead += 1;
        return sendAccountRead === 1 ? [ADDRESS] : [RECIPIENT];
      },
    });
    await expect(sendNativeTransaction(changingSendProvider, {
      from: ADDRESS,
      to: RECIPIENT,
      amount: "0.1",
    })).rejects.toMatchObject({ code: "ACCOUNT_NOT_AUTHORIZED" });
    expect(sendAccountRead).toBe(2);
    expect(changingSendProvider.request).not.toHaveBeenCalledWith(
      expect.objectContaining({ method: "eth_sendTransaction" })
    );
  });

  test("enforces uint256 bounds for transaction values and RPC balances", async () => {
    const maxUint256 = (1n << 256n) - 1n;
    const maxNativeAmount = formatNativeAmount(maxUint256, 18);
    const outOfRangeNativeAmount = formatNativeAmount(maxUint256 + 1n, 18);
    expect(parseNativeAmount(maxNativeAmount, 18)).toBe(maxUint256);
    expect(() => parseNativeAmount(outOfRangeNativeAmount, 18))
      .toThrow(/maximum value supported by this network/);

    const validBalanceProvider = createProvider({
      eth_getBalance: () => `0x${maxUint256.toString(16)}`,
    });
    await expect(readNativeBalance(validBalanceProvider, ADDRESS))
      .resolves.toMatchObject({ balanceWei: maxUint256.toString() });

    const invalidBalanceProvider = createProvider({
      eth_getBalance: () => `0x${(maxUint256 + 1n).toString(16)}`,
    });
    await expect(readNativeBalance(invalidBalanceProvider, ADDRESS))
      .rejects.toMatchObject({ code: "INVALID_BALANCE" });
  });

});
