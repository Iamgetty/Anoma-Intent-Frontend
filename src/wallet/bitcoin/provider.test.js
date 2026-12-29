import {
  connectBitcoinWallet,
  formatSatoshis,
  normalizeBitcoinAddress,
  normalizeBitcoinNetwork,
  parseBtcAmount,
  readBitcoinBalance,
  sendBitcoinTransaction,
} from "./provider";

const MAINNET_ADDRESS = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
const OTHER_MAINNET_ADDRESS = "bc1q0l98w5r3v4j5k6m7n8p9q0r2s3t4u5v6w7x8y9";
const TESTNET_ADDRESS = "tb1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
const TXID = "a".repeat(64);

function createProvider(overrides = {}) {
  return {
    requestAccounts: jest.fn().mockResolvedValue([MAINNET_ADDRESS]),
    getAccounts: jest.fn().mockResolvedValue([MAINNET_ADDRESS]),
    getNetwork: jest.fn().mockResolvedValue("livenet"),
    getBalance: jest.fn().mockResolvedValue({ confirmed: 100000000, unconfirmed: 25000000, total: 125000000 }),
    sendBitcoin: jest.fn().mockResolvedValue(TXID),
    ...overrides,
  };
}

describe("Bitcoin wallet adapter", () => {
  test("normalizes wallet network aliases", () => {
    expect(normalizeBitcoinNetwork("livenet")).toBe("mainnet");
    expect(normalizeBitcoinNetwork("bitcoin")).toBe("mainnet");
    expect(normalizeBitcoinNetwork("testnet")).toBe("testnet");
    expect(() => normalizeBitcoinNetwork("unknown")).toThrow(/unsupported Bitcoin network/);
  });

  test("validates addresses against the selected network", () => {
    expect(normalizeBitcoinAddress(MAINNET_ADDRESS, "mainnet")).toBe(MAINNET_ADDRESS);
    expect(normalizeBitcoinAddress(TESTNET_ADDRESS, "testnet")).toBe(TESTNET_ADDRESS);
    expect(() => normalizeBitcoinAddress(TESTNET_ADDRESS, "mainnet")).toThrow(/does not match/);
    expect(() => normalizeBitcoinAddress("not-an-address", "mainnet")).toThrow(/invalid Bitcoin address/);
  });

  test("converts BTC and satoshis exactly", () => {
    expect(parseBtcAmount("1.00000001")).toBe(100000001n);
    expect(parseBtcAmount("0.00000001")).toBe(1n);
    expect(formatSatoshis("125000000")).toBe("1.25");
    expect(formatSatoshis("1")).toBe("0.00000001");
    expect(() => parseBtcAmount("0")).toThrow(/greater than zero/);
    expect(() => parseBtcAmount("0.000000001")).toThrow(/up to 8 decimal places/);
    expect(() => parseBtcAmount("21000001")).toThrow(/supply limit/);
  });

  test("connects only after explicit wallet authorization", async () => {
    const provider = createProvider();
    await expect(connectBitcoinWallet(provider)).resolves.toEqual({
      address: MAINNET_ADDRESS,
      network: "mainnet",
    });
    expect(provider.requestAccounts).toHaveBeenCalledTimes(1);
  });

  test("reads confirmed and unconfirmed balances from the connected wallet", async () => {
    const provider = createProvider();
    await expect(readBitcoinBalance(provider, MAINNET_ADDRESS)).resolves.toMatchObject({
      network: "mainnet",
      confirmedSatoshis: "100000000",
      unconfirmedSatoshis: "25000000",
      totalSatoshis: "125000000",
      btc: "1.25",
    });
  });

  test("rejects inconsistent balances and accounts not authorized by the wallet", async () => {
    const inconsistent = createProvider({
      getBalance: jest.fn().mockResolvedValue({ confirmed: 100, unconfirmed: 50, total: 100 }),
    });
    await expect(readBitcoinBalance(inconsistent, MAINNET_ADDRESS)).rejects.toMatchObject({ code: "INVALID_BALANCE" });
    const unauthorized = createProvider({ getAccounts: jest.fn().mockResolvedValue([OTHER_MAINNET_ADDRESS]) });
    await expect(readBitcoinBalance(unauthorized, MAINNET_ADDRESS)).rejects.toMatchObject({ code: "ACCOUNT_NOT_AUTHORIZED" });
  });

  test("rejects network changes during balance reads", async () => {
    let calls = 0;
    const provider = createProvider({ getNetwork: jest.fn().mockImplementation(() => Promise.resolve(++calls === 1 ? "livenet" : "testnet")) });
    await expect(readBitcoinBalance(provider, MAINNET_ADDRESS)).rejects.toMatchObject({ code: "NETWORK_CHANGED" });
  });

  test("submits a user-authorized Bitcoin payment in satoshis", async () => {
    const provider = createProvider();
    await expect(sendBitcoinTransaction(provider, {
      from: MAINNET_ADDRESS,
      to: OTHER_MAINNET_ADDRESS,
      amount: "0.00000001",
    })).resolves.toMatchObject({ txid: TXID, network: "mainnet", satoshis: "1" });
    expect(provider.sendBitcoin).toHaveBeenCalledWith(OTHER_MAINNET_ADDRESS, 1);
  });

  test("blocks self-transfers and unapproved senders before wallet signing", async () => {
    const provider = createProvider();
    await expect(sendBitcoinTransaction(provider, {
      from: MAINNET_ADDRESS, to: MAINNET_ADDRESS, amount: "0.01",
    })).rejects.toMatchObject({ code: "SELF_TRANSFER" });
    const unauthorized = createProvider({ getAccounts: jest.fn().mockResolvedValue([OTHER_MAINNET_ADDRESS]) });
    await expect(sendBitcoinTransaction(unauthorized, {
      from: MAINNET_ADDRESS, to: OTHER_MAINNET_ADDRESS, amount: "0.01",
    })).rejects.toMatchObject({ code: "ACCOUNT_NOT_AUTHORIZED" });
    expect(provider.sendBitcoin).not.toHaveBeenCalled();
  });

  test("preserves wallet connection rejection", async () => {
    const provider = createProvider({
      requestAccounts: jest.fn().mockRejectedValue(Object.assign(new Error("Rejected"), { code: 4001 })),
    });
    await expect(connectBitcoinWallet(provider)).rejects.toMatchObject({ code: 4001 });
  });
});
