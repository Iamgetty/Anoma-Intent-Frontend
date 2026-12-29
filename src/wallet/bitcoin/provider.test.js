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
const OTHER_MAINNET_ADDRESS = "1BoatSLRHtKNngkdXEeobR76b53LETtpyT";
const TESTNET_ADDRESS = "tb1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
const REGTEST_BASE58_ADDRESS = "mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn";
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

  test("validates Bech32 checksums and network prefixes", () => {
    expect(normalizeBitcoinAddress(MAINNET_ADDRESS, "mainnet")).toBe(MAINNET_ADDRESS);
    expect(normalizeBitcoinAddress(OTHER_MAINNET_ADDRESS, "mainnet")).toBe(OTHER_MAINNET_ADDRESS);
    expect(() => normalizeBitcoinAddress(TESTNET_ADDRESS, "mainnet")).toThrow(/different network/);
    expect(() => normalizeBitcoinAddress("not-an-address", "mainnet")).toThrow(/malformed Bitcoin address/);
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
    await expect(connectBitcoinWallet(provider)).resolves.toEqual({ address: MAINNET_ADDRESS, network: "mainnet" });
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
      from: MAINNET_ADDRESS, to: OTHER_MAINNET_ADDRESS, amount: "0.00000001",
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


  test("rejects null, empty and accessor-backed satoshi balance fields", async () => {
    for (const value of [null, "", true, 1.5]) {
      const provider = createProvider({
        getBalance: jest.fn().mockResolvedValue({ confirmed: value, unconfirmed: 0, total: 0 }),
      });
      await expect(readBitcoinBalance(provider, MAINNET_ADDRESS)).rejects.toMatchObject({ code: "INVALID_BALANCE" });
    }
    const balance = { unconfirmed: 0, total: 0 };
    Object.defineProperty(balance, "confirmed", {
      enumerable: true,
      get() { throw new Error("confirmed getter executed"); },
    });
    const provider = createProvider({ getBalance: jest.fn().mockResolvedValue(balance) });
    await expect(readBitcoinBalance(provider, MAINNET_ADDRESS)).rejects.toMatchObject({ code: "INVALID_BALANCE" });
  });

  test("safely handles accessor-backed Bitcoin wallet rejection details", async () => {
    const rejection = {};
    Object.defineProperties(rejection, {
      message: { get() { throw new Error("message getter executed"); } },
      code: { get() { throw new Error("code getter executed"); } },
    });
    const provider = createProvider({ requestAccounts: jest.fn().mockRejectedValue(rejection) });
    await expect(connectBitcoinWallet(provider)).rejects.toMatchObject({
      code: "CONNECTION_FAILED",
      message: "Bitcoin wallet connection was rejected.",
    });
  });



  test("normalizes uppercase Bech32 accounts before balance and send authorization checks", async () => {
    const uppercaseAddress = MAINNET_ADDRESS.toUpperCase();
    const provider = createProvider({
      requestAccounts: jest.fn().mockResolvedValue([uppercaseAddress]),
      getAccounts: jest.fn().mockResolvedValue([uppercaseAddress]),
    });
    await expect(connectBitcoinWallet(provider)).resolves.toEqual({
      address: MAINNET_ADDRESS,
      network: "mainnet",
    });
    await expect(readBitcoinBalance(provider, MAINNET_ADDRESS)).resolves.toMatchObject({
      address: MAINNET_ADDRESS,
      network: "mainnet",
    });
    await expect(sendBitcoinTransaction(provider, {
      from: MAINNET_ADDRESS,
      to: OTHER_MAINNET_ADDRESS,
      amount: "0.001",
    })).resolves.toMatchObject({ network: "mainnet", satoshis: "100000" });
  });



  test("rejects balance reads and sends when the wallet account changes during preflight", async () => {
    let balanceAccountRead = 0;
    const changingBalanceProvider = createProvider({
      getAccounts: jest.fn().mockImplementation(() => {
        balanceAccountRead += 1;
        return balanceAccountRead === 1 ? [MAINNET_ADDRESS] : [OTHER_MAINNET_ADDRESS];
      }),
    });
    await expect(readBitcoinBalance(changingBalanceProvider, MAINNET_ADDRESS))
      .rejects.toMatchObject({ code: "ACCOUNT_NOT_AUTHORIZED" });

    let sendAccountRead = 0;
    const changingSendProvider = createProvider({
      getAccounts: jest.fn().mockImplementation(() => {
        sendAccountRead += 1;
        return sendAccountRead === 1 ? [MAINNET_ADDRESS] : [OTHER_MAINNET_ADDRESS];
      }),
    });
    await expect(sendBitcoinTransaction(changingSendProvider, {
      from: MAINNET_ADDRESS,
      to: OTHER_MAINNET_ADDRESS,
      amount: "0.001",
    })).rejects.toMatchObject({ code: "ACCOUNT_NOT_AUTHORIZED" });
    expect(changingSendProvider.sendBitcoin).not.toHaveBeenCalled();
  });



  test("accepts testnet-version Base58 addresses on regtest", () => {
    expect(normalizeBitcoinAddress(REGTEST_BASE58_ADDRESS, "regtest")).toBe(REGTEST_BASE58_ADDRESS);
    expect(() => normalizeBitcoinAddress(TESTNET_ADDRESS, "regtest")).toThrow(/malformed Bitcoin address/);
  });

});
