import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";
import {
  getBalance,
  getIntents,
  getPrices,
  getTransactions,
  requestFaucet,
  sendTransaction,
  submitIntent,
} from "./api/client";

jest.mock("./api/client", () => ({
  getBalance: jest.fn(),
  getIntents: jest.fn(),
  getPrices: jest.fn(),
  getTransactions: jest.fn(),
  requestFaucet: jest.fn(),
  sendTransaction: jest.fn(),
  submitIntent: jest.fn(),
}));

describe("wallet screen integration", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getBalance.mockResolvedValue({ user: "alice", balances: { ETH: 2 } });
    getIntents.mockResolvedValue([]);
    getPrices.mockResolvedValue({ ethereum: { usd: 3000 } });
    getTransactions.mockResolvedValue([]);
    requestFaucet.mockResolvedValue({ user: "alice", balances: {} });
    sendTransaction.mockResolvedValue({
      senderBalance: { balances: { ETH: 1 } },
      tx: { id: "tx-1", from: "alice", to: "bob", amount: 1, token: "ETH" },
    });
    submitIntent.mockResolvedValue({
      intent: { id: "intent-1", maker: "alice", amount: 1, from_asset: "ETH", to_asset: "XAN" },
    });
    window.alert = jest.fn();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: jest.fn().mockResolvedValue(undefined) },
    });
  });

  test("loads wallet data through the API client", async () => {
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledWith("alice", expect.objectContaining({ signal: expect.any(AbortSignal) })));
    expect(getTransactions).toHaveBeenCalledTimes(1);
    expect(getIntents).toHaveBeenCalledTimes(1);
    expect(getPrices).toHaveBeenCalledTimes(1);
    expect(await screen.findByLabelText("ETH balance")).toBeTruthy();
  });

  test("clears transfer and intent drafts when switching accounts", async () => {
    getBalance.mockImplementation(async (user) => ({ user, balances: { ETH: 2 } }));
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledWith("alice", expect.any(Object)));

    fireEvent.click(screen.getByRole("tab", { name: "SEND" }));
    fireEvent.change(screen.getByLabelText("Transfer asset"), { target: { value: "USDC" } });
    fireEvent.change(screen.getByPlaceholderText("Recipient (bob)"), { target: { value: "charlie" } });
    fireEvent.change(screen.getByLabelText("Transfer amount"), { target: { value: "1.25" } });

    fireEvent.click(screen.getByRole("tab", { name: "CREATE-INTENT" }));
    const intentSelects = screen.getAllByRole("combobox");
    fireEvent.change(intentSelects[1], { target: { value: "BTC" } });
    fireEvent.change(intentSelects[2], { target: { value: "SOL" } });
    fireEvent.change(screen.getByLabelText("Intent amount"), { target: { value: "2.5" } });

    fireEvent.change(screen.getByLabelText("Account ID"), { target: { value: "bob" } });
    await waitFor(() => expect(getBalance).toHaveBeenCalledWith("bob", expect.any(Object)));

    fireEvent.click(screen.getByRole("tab", { name: "SEND" }));
    expect(screen.getByPlaceholderText("Recipient (bob)").value).toBe("");
    expect(screen.getByLabelText("Transfer asset").value).toBe("ETH");
    expect(screen.getByLabelText("Transfer amount").value).toBe("");

    fireEvent.click(screen.getByRole("tab", { name: "CREATE-INTENT" }));
    expect(screen.getByLabelText("Input asset").value).toBe("ETH");
    expect(screen.getByLabelText("Output asset").value).toBe("XAN");
    expect(screen.getByLabelText("Intent amount").value).toBe("");
  });

  test("rejects self-transfers before calling the API", async () => {
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledWith("alice", expect.objectContaining({ signal: expect.any(AbortSignal) })));
    fireEvent.click(screen.getByRole("tab", { name: "SEND" }));
    fireEvent.change(screen.getByPlaceholderText("Recipient (bob)"), {
      target: { value: "alice" },
    });
    fireEvent.change(screen.getByLabelText("Transfer amount"), {
      target: { value: "1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(sendTransaction).not.toHaveBeenCalled();
    expect((await screen.findByRole("alert")).textContent).toContain("Sender and recipient must be different.");
  });

  test("blocks transfers when the last successful balance is stale", async () => {
    getBalance.mockResolvedValueOnce({ user: "alice", balances: { ETH: "5" } })
      .mockRejectedValueOnce(new Error("Balance refresh failed"));
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("tab", { name: "SEND" }));
    fireEvent.click(screen.getByRole("button", { name: "Refresh balance" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Balance refresh failed"));
    expect(screen.getByRole("button", { name: "Send" }).disabled).toBe(true);
    fireEvent.submit(screen.getByRole("form", { name: "Send Tokens" }));
    expect(sendTransaction).not.toHaveBeenCalled();
  });

  test("blocks transfers while the selected account balance is unavailable", async () => {
    getBalance.mockRejectedValueOnce(new Error("Balance service offline"));
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledWith("alice", expect.any(Object)));
    fireEvent.click(screen.getByRole("tab", { name: "SEND" }));
    fireEvent.change(screen.getByPlaceholderText("Recipient (bob)"), { target: { value: "bob" } });
    fireEvent.change(screen.getByLabelText("Transfer amount"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(sendTransaction).not.toHaveBeenCalled();
    expect((await screen.findByRole("alert")).textContent).toContain("Balance service offline");
  });

  test("submits normalized transfer data", async () => {
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledWith("alice", expect.objectContaining({ signal: expect.any(AbortSignal) })));
    fireEvent.click(screen.getByRole("tab", { name: "SEND" }));
    fireEvent.change(screen.getByPlaceholderText("Recipient (bob)"), {
      target: { value: " charlie " },
    });
    fireEvent.change(screen.getByLabelText("Transfer amount"), {
      target: { value: "1.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(sendTransaction).toHaveBeenCalledWith({
      from: "alice",
      to: "charlie",
      token: "ETH",
      amount: 1.5,
    }));
  });

  test("clearly labels successful transfers as demo-ledger records, not on-chain submissions", async () => {
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledWith("alice", expect.objectContaining({ signal: expect.any(AbortSignal) })));
    fireEvent.click(screen.getByRole("tab", { name: "SEND" }));
    fireEvent.change(screen.getByLabelText("Transfer amount"), { target: { value: "1" } });
    expect(screen.getByText("Demo backend only: transfers update the in-memory demo ledger. No on-chain transaction is submitted.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Demo transfer recorded. No on-chain transaction was submitted.")).toBeTruthy();
  });

  test("rejects same-asset swaps before calling the API", async () => {
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledWith("alice", expect.objectContaining({ signal: expect.any(AbortSignal) })));
    fireEvent.click(screen.getByRole("tab", { name: "CREATE-INTENT" }));
    fireEvent.change(screen.getByLabelText("Intent amount"), {
      target: { value: "1" },
    });
    const selects = screen.getAllByRole("combobox");
    fireEvent.change(selects[1], { target: { value: "ETH" } });
    fireEvent.change(selects[2], { target: { value: "ETH" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Intent" }));
    expect(submitIntent).not.toHaveBeenCalled();
    expect((await screen.findByRole("alert")).textContent).toContain("A swap must use two different assets.");
  });

  test("submits a normalized swap intent", async () => {
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledWith("alice", expect.objectContaining({ signal: expect.any(AbortSignal) })));
    fireEvent.click(screen.getByRole("tab", { name: "CREATE-INTENT" }));
    fireEvent.change(screen.getByLabelText("Intent amount"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Intent" }));
    await waitFor(() => expect(submitIntent).toHaveBeenCalledWith({
      maker: "alice",
      action: "swap",
      amount: 2,
      from_asset: "ETH",
      to_asset: "XAN",
    }));
    expect(await screen.findByText(
      "Intent recorded. Backend status: not reported. No solver quote or swap execution was produced."
    )).toBeTruthy();
  });

  test("reports the backend status returned for a newly recorded intent", async () => {
    submitIntent.mockResolvedValueOnce({
      intent: { id: "intent-pending", maker: "alice", action: "swap", amount: 1, from_asset: "ETH", to_asset: "XAN", status: "pending" },
    });
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("tab", { name: "CREATE-INTENT" }));
    fireEvent.change(screen.getByLabelText("Intent amount"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Intent" }));
    expect(await screen.findByText(
      "Intent recorded. Backend status: pending. No solver quote or swap execution was produced."
    )).toBeTruthy();
  });

  test("requests demo funds once and announces the result", async () => {
    requestFaucet.mockResolvedValue({ user: "alice", balances: { ETH: 3 } });
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Request demo funds" }));
    await waitFor(() => expect(requestFaucet).toHaveBeenCalledTimes(1));
    expect(requestFaucet).toHaveBeenCalledWith("alice");
    expect(await screen.findByText("Demo funds updated.")).toBeTruthy();
  });

  test("ignores a late demo-funds response after switching accounts", async () => {
    let resolveAliceFaucet;
    getBalance.mockImplementation((accountId) => Promise.resolve({
      user: accountId,
      balances: { ETH: accountId === "alice" ? 2 : 7 },
    }));
    requestFaucet.mockImplementation(() => new Promise((resolve) => {
      resolveAliceFaucet = resolve;
    }));

    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledWith("alice", expect.any(Object)));
    fireEvent.click(screen.getByRole("button", { name: "Request demo funds" }));
    await waitFor(() => expect(requestFaucet).toHaveBeenCalledWith("alice"));

    fireEvent.change(screen.getByLabelText("Account ID"), { target: { value: "bob" } });
    await waitFor(() => expect(getBalance).toHaveBeenCalledWith("bob", expect.any(Object)));
    await waitFor(() => expect(screen.getByLabelText("ETH balance").textContent).toContain("7"));

    await act(async () => {
      resolveAliceFaucet({ user: "alice", balances: { ETH: 99 } });
    });

    expect(screen.getByLabelText("ETH balance").textContent).toContain("7");
    expect(screen.queryByText("Demo funds updated.")).toBeNull();
  });

  test("reports clipboard failures without a blocking alert", async () => {
    navigator.clipboard.writeText.mockRejectedValueOnce(new Error("Permission denied"));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Copy account ID" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Permission denied");
    expect(window.alert).not.toHaveBeenCalled();
  });

  test.each([
    null,
    { message: { detail: "Permission denied" } },
  ])("uses a safe fallback for malformed wallet clipboard rejections (%p)", async (rejection) => {
    navigator.clipboard.writeText.mockRejectedValueOnce(rejection);
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Copy account ID" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Unable to copy account ID.");
  });

  test("rejects swap intents that exceed the loaded input-asset balance", async () => {
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalled());
    await screen.findByLabelText("ETH balance");
    fireEvent.click(screen.getByRole("tab", { name: "CREATE-INTENT" }));
    fireEvent.change(screen.getByLabelText("Intent amount"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Intent" }));
    expect(submitIntent).not.toHaveBeenCalled();
    expect((await screen.findByRole("alert")).textContent).toContain("Insufficient ETH balance. Available: 2 ETH.");
  });

  test("prevents a demo faucet update from racing a transfer for the same account", async () => {
    let resolveFaucet;
    requestFaucet.mockImplementation(() => new Promise((resolve) => { resolveFaucet = resolve; }));
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Request demo funds" }));
    await waitFor(() => expect(requestFaucet).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("tab", { name: "SEND" }));
    fireEvent.change(screen.getByLabelText("Transfer amount"), { target: { value: "1" } });
    expect(screen.getByRole("button", { name: "Updating balance…" }).disabled).toBe(true);
    fireEvent.submit(screen.getByRole("form", { name: "Send Tokens" }));
    expect(sendTransaction).not.toHaveBeenCalled();

    await act(async () => {
      resolveFaucet({ user: "alice", balances: { ETH: 3 } });
    });
    expect(await screen.findByRole("button", { name: "Send" })).toBeTruthy();
  });

  test("prevents a demo faucet request while a transfer is pending", async () => {
    let resolveTransfer;
    sendTransaction.mockImplementation(() => new Promise((resolve) => { resolveTransfer = resolve; }));
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("tab", { name: "SEND" }));
    fireEvent.change(screen.getByLabelText("Transfer amount"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(sendTransaction).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("tab", { name: "HOME" }));
    expect(screen.getByRole("button", { name: "Updating balance…" }).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Updating balance…" }));
    expect(requestFaucet).not.toHaveBeenCalled();

    await act(async () => {
      resolveTransfer({
        senderBalance: { balances: { ETH: 1 } },
        tx: { id: "tx-1", from: "alice", to: "bob", amount: 1, token: "ETH" },
      });
    });
    expect(await screen.findByRole("button", { name: "Request demo funds" })).toBeTruthy();
  });


  test("blocks intent preflight while the account balance is being updated", async () => {
    let resolveFaucet;
    requestFaucet.mockImplementation(() => new Promise((resolve) => { resolveFaucet = resolve; }));
    render(<App />);
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Request demo funds" }));
    await waitFor(() => expect(requestFaucet).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("tab", { name: "CREATE-INTENT" }));
    expect(screen.getByRole("button", { name: "Updating balance…" }).disabled).toBe(true);
    fireEvent.submit(screen.getByRole("form", { name: "Create Intent" }));
    expect(submitIntent).not.toHaveBeenCalled();

    await act(async () => {
      resolveFaucet({ user: "alice", balances: { ETH: 3 } });
    });
    expect(await screen.findByRole("button", { name: "Create Intent" })).toBeTruthy();
  });

});
