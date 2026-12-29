import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";

const ACCOUNT = "0x1111111111111111111111111111111111111111";
const RECIPIENT = "0x2222222222222222222222222222222222222222";
const HASH = `0x${"a".repeat(64)}`;

function createWalletProvider({ chainId = "0x1" } = {}) {
  const listeners = {};
  let currentChainId = chainId;
  let receipt = null;
  const provider = {
    request: jest.fn(async ({ method, params }) => {
      if (method === "eth_requestAccounts" || method === "eth_accounts") return [ACCOUNT];
      if (method === "eth_chainId") return currentChainId;
      if (method === "eth_getBalance") return "0x16345785d8a0000";
      if (method === "eth_sendTransaction") return HASH;
      if (method === "eth_getTransactionReceipt") return receipt;
      if (method === "wallet_switchEthereumChain") {
        currentChainId = params[0].chainId;
        if (listeners.chainChanged) listeners.chainChanged(currentChainId);
        return null;
      }
      throw new Error(`Unexpected provider method: ${method}`);
    }),
    on: jest.fn((event, listener) => { listeners[event] = listener; }),
    removeListener: jest.fn((event) => { delete listeners[event]; }),
    emit(event, value) { if (listeners[event]) listeners[event](value); },
    setReceipt(value) { receipt = value; },
  };
  return provider;
}

describe("live EVM wallet application", () => {
  beforeEach(() => {
    delete window.ethereum;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: jest.fn().mockResolvedValue(undefined) },
    });
  });

  afterEach(() => {
    delete window.ethereum;
  });

  test("does not load demo account, balance or transaction data on startup", () => {
    render(<App />);
    expect(screen.getByText(/Connect your own wallet/)).toBeTruthy();
    expect(screen.queryByText(/DEMO MODE/i)).toBeNull();
    expect(screen.queryByText(/Alice|Bob/)).toBeNull();
    expect(screen.getByRole("button", { name: "Connect EVM wallet" })).toBeTruthy();
  });

  test("connects an injected wallet and reads the current native balance", async () => {
    const provider = createWalletProvider();
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    expect(await screen.findByText("Wallet connected")).toBeTruthy();
    expect((await screen.findByLabelText("Native balance")).textContent).toContain("0.1 ETH");
    expect(provider.request).toHaveBeenCalledWith({ method: "eth_requestAccounts" });
    expect(provider.request).toHaveBeenCalledWith({ method: "eth_getBalance", params: [ACCOUNT, "latest"] });
  });

  test("submits a native transfer only through the connected wallet provider", async () => {
    const provider = createWalletProvider();
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");

    fireEvent.change(screen.getByLabelText("Recipient address"), { target: { value: RECIPIENT } });
    fireEvent.change(screen.getByLabelText("Native amount"), { target: { value: "0.25" } });
    fireEvent.click(screen.getByRole("button", { name: "Review and send" }));

    await waitFor(() => expect(provider.request).toHaveBeenCalledWith({
      method: "eth_sendTransaction",
      params: [{ from: ACCOUNT, to: RECIPIENT, value: "0x3782dace9d90000" }],
    }));
    expect(await screen.findByText(/Submitted; confirmation not yet checked/)).toBeTruthy();
    expect(screen.getByText(HASH)).toBeTruthy();
  });

  test("does not report confirmation until the provider returns a successful receipt", async () => {
    const provider = createWalletProvider();
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");
    fireEvent.change(screen.getByLabelText("Recipient address"), { target: { value: RECIPIENT } });
    fireEvent.change(screen.getByLabelText("Native amount"), { target: { value: "0.1" } });
    fireEvent.click(screen.getByRole("button", { name: "Review and send" }));
    await screen.findByText(/Submitted; confirmation not yet checked/);

    fireEvent.click(screen.getByRole("button", { name: "Check confirmation" }));
    expect(await screen.findByText("Pending confirmation")).toBeTruthy();

    provider.setReceipt({ status: "0x1", blockNumber: "0x10" });
    fireEvent.click(screen.getByRole("button", { name: "Check confirmation" }));
    expect(await screen.findByText("Confirmed on chain")).toBeTruthy();
  });

  test("allows recovery from an unsupported wallet network", async () => {
    const provider = createWalletProvider({ chainId: "0x999999" });
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    expect(await screen.findByText(/not currently supported/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("EVM network"), { target: { value: "1" } });
    await waitFor(() => expect(provider.request).toHaveBeenCalledWith({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0x1" }],
    }));
    expect(await screen.findByText("Wallet connected")).toBeTruthy();
  });

  test("disconnects this app without asking for or retaining wallet secrets", async () => {
    const provider = createWalletProvider();
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");
    fireEvent.click(screen.getByRole("button", { name: "Disconnect this app" }));
    expect(await screen.findByRole("button", { name: "Connect EVM wallet" })).toBeTruthy();
    expect(screen.queryByText("Wallet connected")).toBeNull();
    expect(provider.request.mock.calls.some(([request]) => /private|seed|mnemonic/i.test(request.method))).toBe(false);
  });
});
