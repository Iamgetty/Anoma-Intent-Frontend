import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { getBalance, getIntents, getPrices, getTransactions, requestFaucet, sendTransaction, submitIntent } from "./api/client";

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


  test("keeps transfer locks per account while allowing other accounts to submit", async () => {
    let resolveAlice;
    let resolveBob;
    getBalance.mockImplementation(async (user) => ({ user, balances: { ETH: "10" } }));
    sendTransaction
      .mockImplementationOnce(() => new Promise((resolve) => { resolveAlice = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveBob = resolve; }));

    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("tab", { name: "SEND" }));
    fireEvent.change(screen.getByPlaceholderText("Recipient (bob)"), { target: { value: "bob" } });
    fireEvent.change(screen.getByLabelText("Transfer amount"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(sendTransaction).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText("Account ID"), { target: { value: "bob" } });
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(2));
    fireEvent.change(screen.getByPlaceholderText("Recipient (bob)"), { target: { value: "alice" } });
    fireEvent.change(screen.getByLabelText("Transfer amount"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(sendTransaction).toHaveBeenCalledTimes(2));

    fireEvent.change(screen.getByLabelText("Account ID"), { target: { value: "alice" } });
    await waitFor(() => expect(screen.getByLabelText("Account ID").value).toBe("alice"));
    expect(screen.getByRole("button", { name: "Sending…" }).disabled).toBe(true);
    fireEvent.submit(screen.getByRole("form", { name: "Send Tokens" }));
    expect(sendTransaction).toHaveBeenCalledTimes(2);

    await act(async () => resolveAlice({
      senderBalance: { balances: { ETH: "9" } },
      tx: { id: "alice-tx", from: "alice", to: "bob", token: "ETH", amount: 1 },
    }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Send" }).disabled).toBe(false));
    expect(screen.getByText("Demo transfer recorded. No on-chain transaction was submitted.")).toBeTruthy();

    await act(async () => resolveBob({
      senderBalance: { balances: { ETH: "9" } },
      tx: { id: "bob-tx", from: "bob", to: "alice", token: "ETH", amount: 1 },
    }));
    expect(screen.getByText("Demo transfer recorded. No on-chain transaction was submitted.")).toBeTruthy();
  });

  test("keeps intent locks per account while allowing other accounts to submit", async () => {
    let resolveAlice;
    let resolveBob;
    getBalance.mockImplementation(async (user) => ({ user, balances: { ETH: "10" } }));
    submitIntent
      .mockImplementationOnce(() => new Promise((resolve) => { resolveAlice = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveBob = resolve; }));

    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("tab", { name: "CREATE-INTENT" }));
    fireEvent.change(screen.getByLabelText("Intent amount"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Intent" }));
    await waitFor(() => expect(submitIntent).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText("Account ID"), { target: { value: "bob" } });
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(2));
    fireEvent.change(screen.getByLabelText("Intent amount"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Intent" }));
    await waitFor(() => expect(submitIntent).toHaveBeenCalledTimes(2));

    fireEvent.change(screen.getByLabelText("Account ID"), { target: { value: "alice" } });
    await waitFor(() => expect(screen.getByLabelText("Account ID").value).toBe("alice"));
    expect(screen.getByRole("button", { name: "Creating…" }).disabled).toBe(true);
    fireEvent.submit(screen.getByRole("form", { name: "Create Intent" }));
    expect(submitIntent).toHaveBeenCalledTimes(2);

    await act(async () => resolveAlice({
      intent: { id: "alice-intent", maker: "alice", action: "swap", amount: 1, from_asset: "ETH", to_asset: "XAN", status: "pending" },
    }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Create Intent" }).disabled).toBe(false));
    expect(screen.getByText(/Backend status: pending/)).toBeTruthy();

    await act(async () => resolveBob({
      intent: { id: "bob-intent", maker: "bob", action: "swap", amount: 1, from_asset: "ETH", to_asset: "XAN", status: "pending" },
    }));
    expect(screen.getByText(/Backend status: pending/)).toBeTruthy();
  });


  test("keeps faucet requests locked per account while allowing another account to request funds", async () => {
    let resolveAlice;
    let resolveBob;
    getBalance.mockImplementation(async (user) => ({ user, balances: {} }));
    requestFaucet
      .mockImplementationOnce(() => new Promise((resolve) => { resolveAlice = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveBob = resolve; }));

    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Request demo funds" }));
    await waitFor(() => expect(requestFaucet).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText("Account ID"), { target: { value: "bob" } });
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole("button", { name: "Request demo funds" }));
    await waitFor(() => expect(requestFaucet).toHaveBeenCalledTimes(2));

    fireEvent.change(screen.getByLabelText("Account ID"), { target: { value: "alice" } });
    await waitFor(() => expect(screen.getByLabelText("Account ID").value).toBe("alice"));
    expect(screen.getByRole("button", { name: "Requesting…" }).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Requesting…" }));
    expect(requestFaucet).toHaveBeenCalledTimes(2);

    await act(async () => resolveAlice({ user: "alice", balances: { ETH: "5" } }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Request demo funds" }).disabled).toBe(false));
    expect(screen.getByText("Demo funds updated.")).toBeTruthy();

    await act(async () => resolveBob({ user: "bob", balances: { ETH: "5" } }));
    expect(screen.getByText("Demo funds updated.")).toBeTruthy();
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
