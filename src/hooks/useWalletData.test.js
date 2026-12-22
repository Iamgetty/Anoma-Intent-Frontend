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

  test("loads account and market data with one cancellation signal", async () => {
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(result.current.balance).toMatchObject({ user: "alice" }));
    const signal = getBalance.mock.calls[0][1].signal;
    expect(getTransactions.mock.calls[0][0].signal).toBe(signal);
    expect(getIntents.mock.calls[0][0].signal).toBe(signal);
    expect(getPrices.mock.calls[0][0].signal).toBe(signal);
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

  test("allows callers to update returned wallet data state", async () => {
    const { result } = renderHook(() => useWalletData("alice", 0));
    await waitFor(() => expect(result.current.balance).toBeTruthy());
    act(() => result.current.setIntents([{ id: "intent-1" }]));
    expect(result.current.intents).toEqual([{ id: "intent-1" }]);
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
});
