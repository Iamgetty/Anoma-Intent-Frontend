import { act, renderHook, waitFor } from "@testing-library/react";
import useWalletData from "./useWalletData";
import { getBalance, getIntents, getPrices, getTransactions } from "../api/client";

jest.mock("../api/client", () => ({
  getBalance: jest.fn(),
  getIntents: jest.fn(),
  getPrices: jest.fn(),
  getTransactions: jest.fn(),
}));

describe("useWalletData", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getBalance.mockImplementation(async (user) => ({ user, balances: {} }));
    getIntents.mockResolvedValue([]);
    getPrices.mockResolvedValue({ ethereum: { usd: 3000 } });
    getTransactions.mockResolvedValue([]);
  });

  test("loads account and market data with independent cancellation signals", async () => {
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(result.current.balance).toMatchObject({ user: "alice" }));
    const signals = [
      getBalance.mock.calls[0][1].signal,
      getTransactions.mock.calls[0][0].signal,
      getIntents.mock.calls[0][0].signal,
      getPrices.mock.calls[0][0].signal,
    ];
    signals.forEach((signal) => expect(signal).toBeInstanceOf(AbortSignal));
    expect(signals[1]).toBe(signals[2]);
    expect(new Set(signals).size).toBe(3);
    expect(result.current.prices.ethereum.usd).toBe(3000);
  });

  test("aborts the old account request and ignores its late response", async () => {
    let resolveAlice;
    let resolveBob;
    getBalance
      .mockImplementationOnce(() => new Promise((resolve) => { resolveAlice = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveBob = resolve; }));
    const { result, rerender } = renderHook(({ user }) => useWalletData(user, 0), {
      initialProps: { user: "alice" },
    });
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(1));
    const aliceSignal = getBalance.mock.calls[0][1].signal;
    rerender({ user: "bob" });
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(2));
    expect(result.current.balance).toBeNull();
    expect(aliceSignal.aborted).toBe(true);
    await act(async () => {
      resolveBob({ user: "bob", balances: { ETH: 3 } });
    });
    await waitFor(() => expect(result.current.balance).toMatchObject({ user: "bob" }));
    await act(async () => {
      resolveAlice({ user: "alice", balances: { ETH: 99 } });
    });
    expect(result.current.balance).toMatchObject({ user: "bob", balances: { ETH: 3 } });
  });

  test("does not expose the previous account's balances or activity after switching accounts", async () => {
    getTransactions
      .mockResolvedValueOnce([{ id: "alice-tx", from: "alice", to: "bob" }])
      .mockImplementationOnce(() => new Promise(() => {}));
    getIntents
      .mockResolvedValueOnce([{ id: "alice-intent", maker: "alice" }])
      .mockImplementationOnce(() => new Promise(() => {}));
    getBalance
      .mockResolvedValueOnce({ user: "alice", balances: { ETH: "5" } })
      .mockImplementationOnce(() => new Promise(() => {}));

    const { result, rerender } = renderHook(({ user }) => useWalletData(user, 0), {
      initialProps: { user: "alice" },
    });
    await waitFor(() => {
      expect(result.current.txs).toHaveLength(1);
      expect(result.current.intents).toHaveLength(1);
      expect(result.current.balance).toMatchObject({ user: "alice" });
    });

    rerender({ user: "bob" });
    expect(result.current.balance).toBeNull();
    expect(result.current.txs).toEqual([]);
    expect(result.current.intents).toEqual([]);
    expect(result.current.balanceError).toBeNull();
    expect(result.current.transactionsError).toBeNull();
    expect(result.current.intentsError).toBeNull();
  });

  test("scopes backend-wide transfer and intent feeds to the selected account", async () => {
    getTransactions.mockResolvedValue([
      { id: "alice-sent", from: "alice", to: "bob" },
      { id: "alice-received", from: "bob", to: "alice" },
      { id: "bob-only", from: "bob", to: "carol" },
      { id: "unattributed" },
    ]);
    getIntents.mockResolvedValue([
      { id: "alice-intent", maker: "alice" },
      { id: "bob-intent", maker: "bob" },
      { id: "unknown-intent" },
    ]);

    const { result, rerender } = renderHook(({ user }) => useWalletData(user, 0), {
      initialProps: { user: "alice" },
    });
    await waitFor(() => {
      expect(result.current.txs).toHaveLength(2);
      expect(result.current.intents).toHaveLength(1);
    });
    expect(result.current.txs.map((item) => item.id)).toEqual(["alice-sent", "alice-received"]);
    expect(result.current.intents[0].id).toBe("alice-intent");

    rerender({ user: "bob" });
    await waitFor(() => {
      expect(result.current.txs).toHaveLength(3);
      expect(result.current.intents).toHaveLength(1);
    });
    expect(result.current.txs.map((item) => item.id)).toEqual([
      "alice-sent", "alice-received", "bob-only",
    ]);
    expect(result.current.intents[0].id).toBe("bob-intent");
  });

  test("aborts requests and clears the refresh timer on unmount", async () => {
    jest.useFakeTimers();
    const { unmount } = renderHook(() => useWalletData("alice", 15000));
    await act(async () => Promise.resolve());
    const signal = getBalance.mock.calls[0][1].signal;
    unmount();
    expect(signal.aborted).toBe(true);
    act(() => jest.advanceTimersByTime(30000));
    expect(getPrices).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  test("skips scheduled price polls while a previous request is still pending", async () => {
    jest.useFakeTimers();
    let resolveFirstPriceRequest;
    getPrices
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirstPriceRequest = resolve; }))
      .mockResolvedValue({ ethereum: { usd: 3200 } });

    const { result, unmount } = renderHook(() => useWalletData("alice", 1000));
    expect(getPrices).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(getPrices).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveFirstPriceRequest({ ethereum: { usd: 3100 } });
    });
    expect(result.current.prices.ethereum.usd).toBe(3100);

    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(getPrices).toHaveBeenCalledTimes(2);
    expect(result.current.prices.ethereum.usd).toBe(3200);

    unmount();
    jest.useRealTimers();
  });

  test("honors Retry-After before the next scheduled market-price poll", async () => {
    jest.useFakeTimers();
    getPrices
      .mockRejectedValueOnce({
        message: "Rate limit exceeded",
        retryable: true,
        retryAfterMs: 3000,
      })
      .mockResolvedValue({ ethereum: { usd: 3200 } });

    const { result, unmount } = renderHook(() => useWalletData("alice", 1000));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.pricesError).toContain("Rate limit exceeded");
    expect(result.current.pricesError).toContain("3 seconds");
    expect(getPrices).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(getPrices).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(1000);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(getPrices).toHaveBeenCalledTimes(2);
    expect(result.current.prices.ethereum.usd).toBe(3200);
    expect(result.current.pricesError).toBeNull();

    unmount();
    jest.useRealTimers();
  });

  test("surfaces synchronous API invocation failures and recovers on retry", async () => {
    getBalance
      .mockImplementationOnce(() => { throw new Error("Balance configuration invalid"); })
      .mockResolvedValueOnce({ user: "alice", balances: { ETH: "2" } });
    getTransactions
      .mockImplementationOnce(() => { throw new Error("Transaction configuration invalid"); })
      .mockResolvedValueOnce([{ id: "tx-1", from: "alice", to: "bob" }]);
    getIntents
      .mockImplementationOnce(() => { throw new Error("Intent configuration invalid"); })
      .mockResolvedValueOnce([{ id: "intent-1", maker: "alice" }]);

    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => {
      expect(result.current.balanceError).toBe("Balance configuration invalid");
      expect(result.current.transactionsError).toBe("Transaction configuration invalid");
      expect(result.current.intentsError).toBe("Intent configuration invalid");
    });

    act(() => {
      result.current.refreshBalance();
      result.current.refreshActivity();
    });
    await waitFor(() => {
      expect(result.current.balance).toMatchObject({ user: "alice", balances: { ETH: "2" } });
      expect(result.current.txs).toEqual([{ id: "tx-1", from: "alice", to: "bob" }]);
      expect(result.current.intents).toEqual([{ id: "intent-1", maker: "alice" }]);
    });
    expect(result.current.balanceError).toBeNull();
    expect(result.current.transactionsError).toBeNull();
    expect(result.current.intentsError).toBeNull();
  });

  test("releases the price-poll guard when API invocation throws synchronously", async () => {
    jest.useFakeTimers();
    getPrices
      .mockImplementationOnce(() => { throw new Error("API configuration invalid"); })
      .mockResolvedValue({ ethereum: { usd: 3300 } });

    const { result, unmount } = renderHook(() => useWalletData("alice", 1000));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.pricesError).toBe("API configuration invalid");
    expect(getPrices).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(1000);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(getPrices).toHaveBeenCalledTimes(2);
    expect(result.current.prices.ethereum.usd).toBe(3300);
    expect(result.current.pricesError).toBeNull();

    unmount();
    jest.useRealTimers();
  });

  test("lets an explicit manual refresh bypass a server retry delay", async () => {
    getPrices
      .mockRejectedValueOnce({
        message: "Rate limit exceeded",
        retryable: true,
        retryAfterMs: 60000,
      })
      .mockResolvedValueOnce({ ethereum: { usd: 3500 } });

    const { result, unmount } = renderHook(() => useWalletData("alice", 0));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(getPrices).toHaveBeenCalledTimes(1);
    expect(result.current.pricesError).toContain("Rate limit exceeded");

    await act(async () => {
      result.current.refreshPrices();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(getPrices).toHaveBeenCalledTimes(2);
    expect(result.current.prices.ethereum.usd).toBe(3500);
    expect(result.current.pricesError).toBeNull();

    unmount();
  });

  test("retries only the selected wallet resource", async () => {
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(1));
    expect(getTransactions).toHaveBeenCalledTimes(1);
    expect(getIntents).toHaveBeenCalledTimes(1);
    expect(getPrices).toHaveBeenCalledTimes(1);

    act(() => result.current.refreshBalance());
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(2));
    expect(getTransactions).toHaveBeenCalledTimes(1);
    expect(getIntents).toHaveBeenCalledTimes(1);
    expect(getPrices).toHaveBeenCalledTimes(1);

    act(() => result.current.refreshActivity());
    await waitFor(() => {
      expect(getTransactions).toHaveBeenCalledTimes(2);
      expect(getIntents).toHaveBeenCalledTimes(2);
    });
    expect(getBalance).toHaveBeenCalledTimes(2);
    expect(getPrices).toHaveBeenCalledTimes(1);

    act(() => result.current.refreshPrices());
    await waitFor(() => expect(getPrices).toHaveBeenCalledTimes(2));
    expect(getBalance).toHaveBeenCalledTimes(2);
    expect(getTransactions).toHaveBeenCalledTimes(2);
  });

  test("allows callers to update returned wallet data state", async () => {
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(result.current.balance).toBeTruthy());
    act(() => result.current.setIntents([{ id: "intent-1" }]));
    expect(result.current.intents).toEqual([{ id: "intent-1" }]);
  });

  test("includes retry timing and request references in market-data errors", async () => {
    getPrices.mockRejectedValueOnce({
      message: "Rate limit exceeded.",
      retryable: true,
      retryAfterMs: 1500,
      requestId: "req-price-1",
    });
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(result.current.pricesError).toContain("Try again in about 2 seconds."));
    expect(result.current.pricesError).toContain("Reference: req-price-1.");
  });

  test("preserves the last successful prices when a later refresh fails", async () => {
    getPrices
      .mockResolvedValueOnce({ ethereum: { usd: 3000 } })
      .mockRejectedValueOnce(new Error("Price provider temporarily unavailable"));
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(result.current.prices.ethereum.usd).toBe(3000));

    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.pricesError).toBe("Price provider temporarily unavailable"));
    expect(result.current.prices).toEqual({ ethereum: { usd: 3000 } });
  });

  test("keeps the previous price warning visible until a retry succeeds", async () => {
    let resolveRetry;
    getPrices
      .mockRejectedValueOnce(new Error("Price provider offline"))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveRetry = resolve; }));
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(result.current.pricesError).toBe("Price provider offline"));

    act(() => result.current.refreshPrices());
    await waitFor(() => expect(getPrices).toHaveBeenCalledTimes(2));
    expect(result.current.pricesError).toBe("Price provider offline");

    await act(async () => resolveRetry({ ethereum: { usd: 3200 } }));
    await waitFor(() => expect(result.current.pricesError).toBeNull());
    expect(result.current.prices.ethereum.usd).toBe(3200);
  });

  test("keeps balance and activity errors visible until their retries succeed", async () => {
    let resolveBalance;
    let resolveTransactions;
    let resolveIntents;
    getBalance
      .mockRejectedValueOnce(new Error("Balance service offline"))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveBalance = resolve; }));
    getTransactions
      .mockRejectedValueOnce(new Error("Transaction service offline"))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveTransactions = resolve; }));
    getIntents
      .mockRejectedValueOnce(new Error("Intent service offline"))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveIntents = resolve; }));

    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => {
      expect(result.current.balanceError).toBe("Balance service offline");
      expect(result.current.transactionsError).toBe("Transaction service offline");
      expect(result.current.intentsError).toBe("Intent service offline");
    });

    act(() => {
      result.current.refreshBalance();
      result.current.refreshActivity();
    });
    await waitFor(() => {
      expect(getBalance).toHaveBeenCalledTimes(2);
      expect(getTransactions).toHaveBeenCalledTimes(2);
      expect(getIntents).toHaveBeenCalledTimes(2);
    });
    expect(result.current.balanceError).toBe("Balance service offline");
    expect(result.current.transactionsError).toBe("Transaction service offline");
    expect(result.current.intentsError).toBe("Intent service offline");

    await act(async () => {
      resolveBalance({ user: "alice", balances: { ETH: "2" } });
      resolveTransactions([{ id: "tx-1", from: "alice", to: "bob" }]);
      resolveIntents([{ id: "intent-1", maker: "alice" }]);
    });
    await waitFor(() => {
      expect(result.current.balanceError).toBeNull();
      expect(result.current.transactionsError).toBeNull();
      expect(result.current.intentsError).toBeNull();
    });
  });

  test("ignores an older market-price response after a newer refresh completes", async () => {
    let resolveFirst;
    getPrices
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce({ ethereum: { usd: 3500 } });
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(getPrices).toHaveBeenCalledTimes(1));

    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.prices.ethereum.usd).toBe(3500));
    await act(async () => resolveFirst({ ethereum: { usd: 1000 } }));
    expect(result.current.prices.ethereum.usd).toBe(3500);
  });

  test("keeps last successful balances and activity visible when a refresh fails", async () => {
    getBalance
      .mockResolvedValueOnce({ user: "alice", balances: { ETH: "4" } })
      .mockRejectedValueOnce(new Error("Balance refresh failed"));
    getTransactions
      .mockResolvedValueOnce([{ id: "tx-1", from: "alice", to: "bob" }])
      .mockRejectedValueOnce(new Error("Transaction refresh failed"));
    getIntents
      .mockResolvedValueOnce([{ id: "intent-1", maker: "alice" }])
      .mockRejectedValueOnce(new Error("Intent refresh failed"));

    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => {
      expect(result.current.balance).toMatchObject({ balances: { ETH: "4" } });
      expect(result.current.txs).toHaveLength(1);
      expect(result.current.intents).toHaveLength(1);
    });

    act(() => result.current.refresh());
    await waitFor(() => {
      expect(result.current.balanceError).toBe("Balance refresh failed");
      expect(result.current.transactionsError).toBe("Transaction refresh failed");
      expect(result.current.intentsError).toBe("Intent refresh failed");
    });
    expect(result.current.balance).toMatchObject({ user: "alice", balances: { ETH: "4" } });
    expect(result.current.txs).toEqual([{ id: "tx-1", from: "alice", to: "bob" }]);
    expect(result.current.intents).toEqual([{ id: "intent-1", maker: "alice" }]);
  });

  test("exposes request errors and retries all resources on demand", async () => {
    getBalance.mockRejectedValueOnce(new Error("Account service offline"));
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(result.current.balanceError).toBe("Account service offline"));
    getBalance.mockResolvedValueOnce({ user: "alice", balances: { ETH: 1 } });
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.balance).toMatchObject({ user: "alice" }));
    expect(result.current.balanceError).toBeNull();
    expect(getBalance).toHaveBeenCalledTimes(2);
  });

  test("records local fetch time for successful prices and preserves it after refresh failure", async () => {
    const nowSpy = jest.spyOn(Date, "now").mockReturnValue(1760000000000);
    getPrices
      .mockResolvedValueOnce({ ethereum: { usd: 3000 } })
      .mockRejectedValueOnce(new Error("Price provider offline"));
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(result.current.pricesFetchedAt).toBe(1760000000000));

    act(() => result.current.refreshPrices());
    await waitFor(() => expect(result.current.pricesError).toBe("Price provider offline"));
    expect(result.current.pricesFetchedAt).toBe(1760000000000);
    nowSpy.mockRestore();
  });

  test("ignores a balance refresh that resolves after a newer balance mutation result", async () => {
    let resolveInitialBalance;
    getBalance.mockImplementationOnce(() => new Promise((resolve) => { resolveInitialBalance = resolve; }));
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(1));

    act(() => {
      result.current.setBalance({ user: "alice", balances: { ETH: "7" } });
    });
    await act(async () => {
      resolveInitialBalance({ user: "alice", balances: { ETH: "99" } });
    });

    expect(result.current.balance).toMatchObject({
      user: "alice",
      balances: { ETH: "7" },
    });
  });

  test("only applies the newest overlapping balance refresh response", async () => {
    let resolveFirst;
    let resolveSecond;
    getBalance
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveSecond = resolve; }));
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(1));

    act(() => result.current.refreshBalance());
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(2));
    await act(async () => {
      resolveSecond({ user: "alice", balances: { ETH: "8" } });
    });
    await waitFor(() => expect(result.current.balance?.balances.ETH).toBe("8"));

    await act(async () => {
      resolveFirst({ user: "alice", balances: { ETH: "2" } });
    });
    expect(result.current.balance).toMatchObject({
      user: "alice",
      balances: { ETH: "8" },
    });
  });


  test("clears a previous balance error when a successful balance mutation updates the snapshot", async () => {
    getBalance.mockRejectedValueOnce(new Error("Balance service unavailable"));
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(result.current.balanceError).toContain("Balance service unavailable"));

    act(() => {
      result.current.setBalance({ user: "alice", balances: { ETH: "4" } });
    });

    expect(result.current.balanceError).toBeNull();
    expect(result.current.balance).toMatchObject({
      user: "alice",
      balances: { ETH: "4" },
    });
  });


  test("does not let an older transaction feed refresh erase a newly recorded transfer", async () => {
    let resolveInitialTransactions;
    getTransactions.mockImplementationOnce(() => new Promise((resolve) => { resolveInitialTransactions = resolve; }));
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(getTransactions).toHaveBeenCalledTimes(1));

    act(() => {
      result.current.setTxs((previous) => [...previous, { id: "new-transfer", from: "alice", to: "bob" }]);
    });
    await act(async () => {
      resolveInitialTransactions([{ id: "old-feed", from: "alice", to: "carol" }]);
    });

    expect(result.current.txs.map((item) => item.id)).toEqual(["new-transfer"]);
  });

  test("does not let an older intent feed refresh erase a newly recorded intent", async () => {
    let resolveInitialIntents;
    getIntents.mockImplementationOnce(() => new Promise((resolve) => { resolveInitialIntents = resolve; }));
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(getIntents).toHaveBeenCalledTimes(1));

    act(() => {
      result.current.setIntents((previous) => [...previous, { id: "new-intent", maker: "alice" }]);
    });
    await act(async () => {
      resolveInitialIntents([{ id: "old-feed", maker: "alice" }]);
    });

    expect(result.current.intents.map((item) => item.id)).toEqual(["new-intent"]);
  });

  test("only applies the newest overlapping transaction and intent feed refreshes", async () => {
    let resolveFirstTransactions;
    let resolveSecondTransactions;
    let resolveFirstIntents;
    let resolveSecondIntents;
    getTransactions
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirstTransactions = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveSecondTransactions = resolve; }));
    getIntents
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirstIntents = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveSecondIntents = resolve; }));
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => {
      expect(getTransactions).toHaveBeenCalledTimes(1);
      expect(getIntents).toHaveBeenCalledTimes(1);
    });

    act(() => result.current.refreshActivity());
    await waitFor(() => {
      expect(getTransactions).toHaveBeenCalledTimes(2);
      expect(getIntents).toHaveBeenCalledTimes(2);
    });
    await act(async () => {
      resolveSecondTransactions([{ id: "latest-tx", from: "alice", to: "bob" }]);
      resolveSecondIntents([{ id: "latest-intent", maker: "alice" }]);
    });
    await waitFor(() => {
      expect(result.current.txs.map((item) => item.id)).toEqual(["latest-tx"]);
      expect(result.current.intents.map((item) => item.id)).toEqual(["latest-intent"]);
    });

    await act(async () => {
      resolveFirstTransactions([{ id: "stale-tx", from: "alice", to: "bob" }]);
      resolveFirstIntents([{ id: "stale-intent", maker: "alice" }]);
    });
    expect(result.current.txs.map((item) => item.id)).toEqual(["latest-tx"]);
    expect(result.current.intents.map((item) => item.id)).toEqual(["latest-intent"]);
  });

});
