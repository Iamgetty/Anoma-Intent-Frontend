import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { getBalance, getIntents, getPrices, getTransactions } from "./api/client";

jest.mock("./api/client", () => ({
  getBalance: jest.fn(),
  getIntents: jest.fn(),
  getPrices: jest.fn(),
  getTransactions: jest.fn(),
  requestFaucet: jest.fn(),
  sendTransaction: jest.fn(),
  submitIntent: jest.fn(),
}));

describe("wallet request lifecycle", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getBalance.mockResolvedValue({ user: "alice", balances: {} });
    getIntents.mockResolvedValue([]);
    getPrices.mockResolvedValue({});
    getTransactions.mockResolvedValue([]);
  });

  test("passes independent AbortSignals to wallet data requests", async () => {
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(1));
    const signals = [
      getBalance.mock.calls[0][1].signal,
      getTransactions.mock.calls[0][0].signal,
      getIntents.mock.calls[0][0].signal,
      getPrices.mock.calls[0][0].signal,
    ];
    signals.forEach((signal) => expect(signal).toBeInstanceOf(AbortSignal));
    expect(signals[1]).toBe(signals[2]);
    expect(new Set(signals).size).toBe(3);
  });

  test("aborts prior account requests when the selected account changes", async () => {
    const view = render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(1));
    const firstSignal = getBalance.mock.calls[0][1].signal;
    fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "bob" } });
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(2));
    expect(firstSignal.aborted).toBe(true);
    expect(getBalance.mock.calls[1][0]).toBe("bob");
    expect(getBalance.mock.calls[1][1].signal.aborted).toBe(false);
    view.unmount();
    expect(getBalance.mock.calls[1][1].signal.aborted).toBe(true);
  });

  test("does not keep the market refresh interval after unmount", async () => {
    jest.useFakeTimers();
    getBalance.mockResolvedValue({ user: "alice", balances: {} });
    const view = render(<App />);
    await waitFor(() => expect(getPrices).toHaveBeenCalledTimes(1));
    view.unmount();
    jest.advanceTimersByTime(30000);
    expect(getPrices).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });
});
