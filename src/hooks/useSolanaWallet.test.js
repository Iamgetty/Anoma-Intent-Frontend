import { act, renderHook, waitFor } from "@testing-library/react";
import useSolanaWallet, { getInjectedSolanaProvider, parseSolAmount } from "./useSolanaWallet";
import { Connection, Keypair, SystemProgram, Transaction } from "@solana/web3.js";



const WALLET_KEYPAIR = Keypair.fromSeed(new Uint8Array(32).fill(1));
const RECIPIENT_KEYPAIR = Keypair.fromSeed(new Uint8Array(32).fill(2));
const ADDRESS = WALLET_KEYPAIR.publicKey.toBase58();
const RECIPIENT = RECIPIENT_KEYPAIR.publicKey.toBase58();
const SIGNATURE = "1".repeat(64);

function createProvider() {
  return {
    network: "mainnet-beta",
    connect: jest.fn().mockResolvedValue({ publicKey: WALLET_KEYPAIR.publicKey }),
    signAndSendTransaction: jest.fn().mockResolvedValue({ signature: SIGNATURE }),
    on: jest.fn(),
    removeListener: jest.fn(),
  };
}

describe("useSolanaWallet", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(Connection.prototype, "getBalance").mockResolvedValue(1000000000);
    jest.spyOn(Connection.prototype, "getLatestBlockhash").mockResolvedValue({
      blockhash: "11111111111111111111111111111111",
      lastValidBlockHeight: 100,
    });
    jest.spyOn(Connection.prototype, "getSignatureStatuses").mockResolvedValue({ value: [null] });
    jest.spyOn(SystemProgram, "transfer").mockReturnValue({});
    jest.spyOn(Transaction.prototype, "add").mockReturnThis();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    delete window.solana;
    delete window.phantom;
    delete window.solflare;
    delete window.backpack;
  });

  test("converts SOL to lamports with exact 9-decimal precision", () => {
    expect(parseSolAmount("1.000000001")).toBe(1000000001n);
    expect(parseSolAmount("0.000000001")).toBe(1n);
    expect(() => parseSolAmount("0")).toThrow(/outside the safe transaction range/);
    expect(() => parseSolAmount("0.0000000001")).toThrow(/up to 9 decimal places/);
  });

  test("connects to the injected wallet and reads the RPC balance", async () => {
    const provider = createProvider();
    Object.defineProperty(window, "solana", { configurable: true, value: provider });
    const { result } = renderHook(() => useSolanaWallet());

    await act(async () => {
      await result.current.connect();
    });

    expect(provider.connect).toHaveBeenCalledTimes(1);
    expect(result.current.account).toBe(ADDRESS);
    expect(result.current.network).toBe("mainnet-beta");
    expect(result.current.publicKey).toBeTruthy();
    expect(result.current.isConnected).toBe(true);
    expect(result.current.isRpcReady).toBe(true);
    expect(result.current.balance.sol).toBe("1");
    expect(Connection.prototype.getBalance).toHaveBeenCalled();
  });

  test("submits a prepared SOL transfer through wallet signing", async () => {
    const provider = createProvider();
    Object.defineProperty(window, "solana", { configurable: true, value: provider });
    const { result } = renderHook(() => useSolanaWallet());

    await act(async () => {
      await result.current.connect();
    });
    expect(result.current.balance).toBeTruthy();
    let sentTransaction;
    await act(async () => {
      sentTransaction = await result.current.send({ to: RECIPIENT, amount: "0.1" });
    });

    expect(result.current.error).toBe("");
    expect(sentTransaction).toBeTruthy();
    expect(SystemProgram.transfer).toHaveBeenCalledWith(expect.objectContaining({ lamports: 100000000 }));
    expect(Transaction.prototype.add).toHaveBeenCalledTimes(1);
    expect(provider.signAndSendTransaction).toHaveBeenCalledTimes(1);
    expect(result.current.transaction.signature).toBe(SIGNATURE);
    expect(result.current.transactionState).toBe("submitted");
  });

  test("does not confirm a signature until RPC reports confirmation", async () => {
    const provider = createProvider();
    Object.defineProperty(window, "solana", { configurable: true, value: provider });
    const { result } = renderHook(() => useSolanaWallet());

    await act(async () => {
      await result.current.connect();
    });
    await act(async () => {
      await result.current.send({ to: RECIPIENT, amount: "0.1" });
    });

    await act(async () => {
      await result.current.refreshTransactionStatus();
    });
    expect(result.current.transactionState).toBe("pending");

    Connection.prototype.getSignatureStatuses.mockResolvedValue({
      value: [{ err: null, confirmationStatus: "finalized" }],
    });
    await act(async () => {
      await result.current.refreshTransactionStatus();
    });
    expect(result.current.transactionState).toBe("confirmed");
  });
  test("ignores a wallet connection that resolves after the app disconnects", async () => {
    let resolveConnection;
    const provider = createProvider();
    provider.connect.mockImplementation(() => new Promise((resolve) => {
      resolveConnection = resolve;
    }));
    Object.defineProperty(window, "solana", { configurable: true, value: provider });
    const { result } = renderHook(() => useSolanaWallet());
    let connectionPromise;

    act(() => {
      connectionPromise = result.current.connect();
    });
    expect(result.current.isConnecting).toBe(true);

    act(() => {
      result.current.disconnect();
      resolveConnection({ publicKey: WALLET_KEYPAIR.publicKey });
    });
    await act(async () => {
      await connectionPromise;
    });

    expect(result.current.isConnected).toBe(false);
    expect(result.current.account).toBe("");
    expect(result.current.balance).toBe(null);
    expect(result.current.isConnecting).toBe(false);
  });

  test("discovers Phantom, Solflare and Backpack injected Solana providers", () => {
    const phantom = { connect: jest.fn() };
    const solflare = { connect: jest.fn() };
    const backpack = { connect: jest.fn() };

    Object.defineProperty(window, "phantom", { configurable: true, value: { solana: phantom } });
    Object.defineProperty(window, "solflare", { configurable: true, value: solflare });
    Object.defineProperty(window, "backpack", { configurable: true, value: { solana: backpack } });
    expect(getInjectedSolanaProvider()).toBe(phantom);

    delete window.phantom;
    expect(getInjectedSolanaProvider()).toBe(solflare);

    delete window.solflare;
    expect(getInjectedSolanaProvider()).toBe(backpack);
  });

  test("ignores incomplete Solana provider objects", () => {
    Object.defineProperty(window, "phantom", { configurable: true, value: { solana: {} } });
    Object.defineProperty(window, "solflare", { configurable: true, value: { request: jest.fn() } });
    expect(getInjectedSolanaProvider()).toBe(null);
  });

  test("ignores a delayed Solana status response after disconnect and reconnect", async () => {
    const provider = createProvider();
    Object.defineProperty(window, "solana", { configurable: true, value: provider });
    const { result } = renderHook(() => useSolanaWallet());

    await act(async () => {
      await result.current.connect();
    });
    await act(async () => {
      await result.current.send({ to: RECIPIENT, amount: "0.1" });
    });

    let resolveOldStatus;
    Connection.prototype.getSignatureStatuses.mockImplementationOnce(() => new Promise((resolve) => {
      resolveOldStatus = resolve;
    }));
    let oldStatusPromise;
    act(() => {
      oldStatusPromise = result.current.refreshTransactionStatus();
    });

    act(() => {
      result.current.disconnect();
    });
    await act(async () => {
      await result.current.connect();
    });
    await act(async () => {
      await result.current.send({ to: RECIPIENT, amount: "0.2" });
    });
    expect(result.current.transactionState).toBe("submitted");

    await act(async () => {
      resolveOldStatus({ value: [{ err: null, confirmationStatus: "finalized" }] });
      await oldStatusPromise;
    });

    expect(result.current.transactionState).toBe("submitted");
    expect(result.current.transaction.signature).toBe(SIGNATURE);
  });

  test("ignores a late Solana send response after disconnect and reconnect", async () => {
    const provider = createProvider();
    let resolveOldSend;
    provider.signAndSendTransaction
      .mockImplementationOnce(() => new Promise((resolve) => { resolveOldSend = resolve; }))
      .mockResolvedValueOnce({ signature: SIGNATURE });
    Object.defineProperty(window, "solana", { configurable: true, value: provider });
    const { result } = renderHook(() => useSolanaWallet());

    await act(async () => {
      await result.current.connect();
    });

    let oldSendPromise;
    act(() => {
      oldSendPromise = result.current.send({ to: RECIPIENT, amount: "0.1" });
    });
    await waitFor(() => expect(provider.signAndSendTransaction).toHaveBeenCalledTimes(1));

    act(() => {
      result.current.disconnect();
    });
    await act(async () => {
      await result.current.connect();
    });
    await act(async () => {
      await result.current.send({ to: RECIPIENT, amount: "0.2" });
    });
    expect(result.current.transactionState).toBe("submitted");

    await act(async () => {
      resolveOldSend({ signature: SIGNATURE });
      await oldSendPromise;
    });

    expect(result.current.transactionState).toBe("submitted");
    expect(result.current.transaction.signature).toBe(SIGNATURE);
    expect(result.current.isSubmitting).toBe(false);
  });

  test("keeps a submitted Solana transaction tied to its original network after a wallet switch", async () => {
    const provider = createProvider();
    Object.defineProperty(window, "solana", { configurable: true, value: provider });
    const { result } = renderHook(() => useSolanaWallet());

    await act(async () => {
      await result.current.connect();
    });
    await act(async () => {
      await result.current.send({ to: RECIPIENT, amount: "0.1" });
    });

    const networkChanged = provider.on.mock.calls.find(([event]) => event === "networkChanged")[1];
    act(() => {
      networkChanged("devnet");
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.network).toBe("devnet");
    expect(result.current.transaction.network).toBe("mainnet-beta");
    expect(result.current.transaction.from).toBe(ADDRESS);

    Connection.prototype.getSignatureStatuses.mockResolvedValueOnce({
      value: [{ err: null, confirmationStatus: "finalized" }],
    });
    await act(async () => {
      await result.current.refreshTransactionStatus();
    });

    expect(result.current.transactionState).toBe("confirmed");
    expect(Connection.prototype.getSignatureStatuses).toHaveBeenCalledWith(
      [SIGNATURE],
      { searchTransactionHistory: true }
    );
  });

  test("can check an existing Solana transaction after switching to an unsupported wallet network", async () => {
    const provider = createProvider();
    Object.defineProperty(window, "solana", { configurable: true, value: provider });
    const { result } = renderHook(() => useSolanaWallet());

    await act(async () => {
      await result.current.connect();
    });
    await act(async () => {
      await result.current.send({ to: RECIPIENT, amount: "0.1" });
    });

    const networkChanged = provider.on.mock.calls.find(([event]) => event === "networkChanged")[1];
    act(() => {
      networkChanged("unsupported-cluster");
    });
    expect(result.current.network).toBe("");
    expect(result.current.transaction.network).toBe("mainnet-beta");

    Connection.prototype.getSignatureStatuses.mockResolvedValueOnce({
      value: [{ err: null, confirmationStatus: "finalized" }],
    });
    await act(async () => {
      await result.current.refreshTransactionStatus();
    });

    expect(result.current.transactionState).toBe("confirmed");
  });

});
