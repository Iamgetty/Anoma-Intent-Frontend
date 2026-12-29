import { act, renderHook } from "@testing-library/react";
import useSolanaWallet, { parseSolAmount } from "./useSolanaWallet";
import { Connection } from "@solana/web3.js";

jest.mock("@solana/web3.js", () => {
  const actual = jest.requireActual("@solana/web3.js");
  return {
    ...actual,
    Connection: jest.fn(() => ({
      getBalance: jest.fn().mockResolvedValue(1000000000),
      getLatestBlockhash: jest.fn().mockResolvedValue({
        blockhash: "11111111111111111111111111111111",
        lastValidBlockHeight: 100,
      }),
      getSignatureStatuses: jest.fn().mockResolvedValue({ value: [null] }),
    })),
  };
});

const ADDRESS = "11111111111111111111111111111111";
const RECIPIENT = "11111111111111111111111111111112";
const SIGNATURE = "1".repeat(64);

function createProvider() {
  return {
    network: "mainnet-beta",
    connect: jest.fn().mockResolvedValue({ publicKey: { toBase58: () => ADDRESS } }),
    signAndSendTransaction: jest.fn().mockResolvedValue({ signature: SIGNATURE }),
    on: jest.fn(),
    removeListener: jest.fn(),
  };
}

describe("useSolanaWallet", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    delete window.solana;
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
    expect(Connection.mock.results[0].value.getBalance).toHaveBeenCalled();
  });

  test("submits a prepared SOL transfer through wallet signing", async () => {
    const provider = createProvider();
    Object.defineProperty(window, "solana", { configurable: true, value: provider });
    const { result } = renderHook(() => useSolanaWallet());

    await act(async () => {
      await result.current.connect();
    });
    await act(async () => {
      await result.current.send({ to: RECIPIENT, amount: "0.1" });
    });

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
      await result.current.send({ to: RECIPIENT, amount: "0.1" });
    });

    await act(async () => {
      await result.current.refreshTransactionStatus();
    });
    expect(result.current.transactionState).toBe("pending");

    Connection.mock.results[0].value.getSignatureStatuses.mockResolvedValue({
      value: [{ err: null, confirmationStatus: "finalized" }],
    });
    await act(async () => {
      await result.current.refreshTransactionStatus();
    });
    expect(result.current.transactionState).toBe("confirmed");
  });
});
