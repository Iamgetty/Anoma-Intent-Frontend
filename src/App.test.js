import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";

const ACCOUNT = "0x1111111111111111111111111111111111111111";
const RECIPIENT = "0x2222222222222222222222222222222222222222";
const HASH = `0x${"a".repeat(64)}`;

function createWalletProvider({ chainId = "0x1", requestHandlers = {} } = {}) {
  const listeners = {};
  let currentChainId = chainId;
  let currentAccounts = [ACCOUNT];
  let receipt = null;
  const provider = {
    request: jest.fn(async ({ method, params }) => {
      if (requestHandlers[method]) return requestHandlers[method](params);
      if (method === "eth_requestAccounts" || method === "eth_accounts") return currentAccounts;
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
    setChainId(value) { currentChainId = value; if (listeners.chainChanged) listeners.chainChanged(value); },
    setAccounts(value) { currentAccounts = value; },
  };
  return provider;
}

describe("live EVM wallet application", () => {
  beforeEach(() => {
    delete window.ethereum;
    delete window.unisat;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: jest.fn().mockResolvedValue(undefined) },
    });
  });

  afterEach(() => {
    delete window.ethereum;
    delete window.unisat;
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

    provider.setReceipt({ status: "0x1", blockNumber: "0x10", transactionHash: HASH });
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
  test("connects a Bitcoin wallet and submits payments through wallet approval", async () => {
    const address = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
    const recipient = "1BoatSLRHtKNngkdXEeobR76b53LETtpyT";
    const txid = "b".repeat(64);
    const provider = {
      requestAccounts: jest.fn().mockResolvedValue([address]),
      getAccounts: jest.fn().mockResolvedValue([address]),
      getNetwork: jest.fn().mockResolvedValue("livenet"),
      getBalance: jest.fn().mockResolvedValue({ confirmed: 100000000, unconfirmed: 0, total: 100000000 }),
      sendBitcoin: jest.fn().mockResolvedValue(txid),
      on: jest.fn(),
      removeListener: jest.fn(),
    };
    window.unisat = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Bitcoin" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect Bitcoin wallet" }));

    expect(await screen.findByText(/Bitcoin wallet connected/)).toBeTruthy();
    expect((await screen.findByLabelText("Bitcoin balance")).textContent).toContain("1 BTC");

    fireEvent.change(screen.getByLabelText("Bitcoin recipient address"), { target: { value: recipient } });
    fireEvent.change(screen.getByLabelText("Bitcoin amount"), { target: { value: "0.001" } });
    fireEvent.click(screen.getByRole("button", { name: "Review and send BTC" }));

    await waitFor(() => expect(provider.sendBitcoin).toHaveBeenCalledWith(recipient, 100000));
    expect(await screen.findByText("Payment submitted")).toBeTruthy();
    expect(screen.getByText(txid)).toBeTruthy();
  });



  test("clears stale account state when a network switch returns no authorized accounts", async () => {
    const provider = createWalletProvider();
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");

    provider.setAccounts([]);
    fireEvent.change(screen.getByLabelText("EVM network"), { target: { value: "8453" } });

    expect(await screen.findByRole("button", { name: "Connect EVM wallet" })).toBeTruthy();
    expect(screen.queryByText("Wallet connected")).toBeNull();
    expect(screen.queryByLabelText("Connected wallet address")).toBeNull();
  });



  test("preserves pending transaction details across network changes and blocks cross-chain receipt checks", async () => {
    const provider = createWalletProvider();
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");
    fireEvent.change(screen.getByLabelText("Recipient address"), { target: { value: RECIPIENT } });
    fireEvent.change(screen.getByLabelText("Native amount"), { target: { value: "0.1" } });
    fireEvent.click(screen.getByRole("button", { name: "Review and send" }));
    await screen.findByText(/Submitted; confirmation not yet checked/);

    act(() => provider.setChainId("0x38"));
    expect(screen.getByText(HASH)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Check confirmation" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Switch to Ethereum to check confirmation.");
    expect(provider.request).not.toHaveBeenCalledWith(expect.objectContaining({ method: "eth_getTransactionReceipt" }));
  });



  test("uses a safe fallback when the wallet rejects with accessor-backed error details", async () => {
    const rejection = {};
    Object.defineProperties(rejection, {
      message: { get() { throw new Error("message getter executed"); } },
      code: { get() { throw new Error("code getter executed"); } },
    });
    const provider = createWalletProvider({
      requestHandlers: { wallet_switchEthereumChain: () => { throw rejection; } },
    });
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");
    fireEvent.change(screen.getByLabelText("EVM network"), { target: { value: "56" } });
    expect((await screen.findByRole("alert")).textContent).toContain("Unable to switch EVM network.");
  });

  test("uses a safe fallback when clipboard rejection details are accessor-backed", async () => {
    const rejection = {};
    Object.defineProperty(rejection, "message", {
      get() { throw new Error("message getter executed"); },
    });
    navigator.clipboard.writeText.mockRejectedValueOnce(rejection);
    const provider = createWalletProvider();
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");
    fireEvent.click(screen.getByRole("button", { name: "Copy address" }));
    expect(await screen.findByText("Unable to copy wallet address.")).toBeTruthy();
  });



  test("preserves submitted Bitcoin transaction details when the wallet network changes", async () => {
    const address = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
    const recipient = "1BoatSLRHtKNngkdXEeobR76b53LETtpyT";
    const txid = "c".repeat(64);
    const listeners = {};
    const provider = {
      requestAccounts: jest.fn().mockResolvedValue([address]),
      getAccounts: jest.fn().mockResolvedValue([address]),
      getNetwork: jest.fn().mockResolvedValue("livenet"),
      getBalance: jest.fn().mockResolvedValue({ confirmed: 100000000, unconfirmed: 0, total: 100000000 }),
      sendBitcoin: jest.fn().mockResolvedValue(txid),
      on: jest.fn((event, listener) => { listeners[event] = listener; }),
      removeListener: jest.fn(),
    };
    window.unisat = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Bitcoin" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect Bitcoin wallet" }));
    await screen.findByText(/Bitcoin wallet connected/);
    fireEvent.change(screen.getByLabelText("Bitcoin recipient address"), { target: { value: recipient } });
    fireEvent.change(screen.getByLabelText("Bitcoin amount"), { target: { value: "0.001" } });
    fireEvent.click(screen.getByRole("button", { name: "Review and send BTC" }));
    await screen.findByText("Payment submitted");

    act(() => listeners.networkChanged("testnet"));
    expect(screen.getByText(txid)).toBeTruthy();
    expect(screen.getByRole("link", { name: "View on Bitcoin explorer" }).href)
      .toContain(`https://mempool.space/tx/${txid}`);
  });

  test("clears stale Bitcoin account state when the provider emits an invalid address", async () => {
    const address = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
    const listeners = {};
    const provider = {
      requestAccounts: jest.fn().mockResolvedValue([address]),
      getAccounts: jest.fn().mockResolvedValue([address]),
      getNetwork: jest.fn().mockResolvedValue("livenet"),
      getBalance: jest.fn().mockResolvedValue({ confirmed: 100000000, unconfirmed: 0, total: 100000000 }),
      sendBitcoin: jest.fn().mockResolvedValue("d".repeat(64)),
      on: jest.fn((event, listener) => { listeners[event] = listener; }),
      removeListener: jest.fn(),
    };
    window.unisat = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Bitcoin" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect Bitcoin wallet" }));
    await screen.findByText(/Bitcoin wallet connected/);

    act(() => listeners.accountsChanged(["not-a-bitcoin-address"]));
    expect(screen.queryByText(/Bitcoin wallet connected/)).toBeNull();
    expect(screen.getByRole("button", { name: "Connect Bitcoin wallet" })).toBeTruthy();
  });



  test("uses a safe fallback for accessor-backed Bitcoin clipboard errors", async () => {
    const address = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
    const rejection = {};
    Object.defineProperty(rejection, "message", {
      get() { throw new Error("message getter executed"); },
    });
    navigator.clipboard.writeText.mockRejectedValueOnce(rejection);
    window.unisat = {
      requestAccounts: jest.fn().mockResolvedValue([address]),
      getAccounts: jest.fn().mockResolvedValue([address]),
      getNetwork: jest.fn().mockResolvedValue("livenet"),
      getBalance: jest.fn().mockResolvedValue({ confirmed: 100000000, unconfirmed: 0, total: 100000000 }),
      sendBitcoin: jest.fn().mockResolvedValue("e".repeat(64)),
      on: jest.fn(),
      removeListener: jest.fn(),
    };
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Bitcoin" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect Bitcoin wallet" }));
    await screen.findByText(/Bitcoin wallet connected/);
    fireEvent.click(screen.getByRole("button", { name: "Copy address" }));
    expect(await screen.findByText("Unable to copy Bitcoin address.")).toBeTruthy();
  });



  test("keeps EVM transfers disabled until the wallet balance has loaded", async () => {
    let resolveBalance;
    const provider = createWalletProvider({
      requestHandlers: {
        eth_getBalance: () => new Promise((resolve) => { resolveBalance = resolve; }),
      },
    });
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    const sendButton = await screen.findByRole("button", { name: "Review and send" });
    expect(sendButton.disabled).toBe(true);
    await act(async () => resolveBalance("0x16345785d8a0000"));
    await waitFor(() => expect(sendButton.disabled).toBe(false));
  });

  test("keeps Bitcoin transfers disabled until the wallet balance has loaded", async () => {
    let resolveBalance;
    const address = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
    window.unisat = {
      requestAccounts: jest.fn().mockResolvedValue([address]),
      getAccounts: jest.fn().mockResolvedValue([address]),
      getNetwork: jest.fn().mockResolvedValue("livenet"),
      getBalance: jest.fn(() => new Promise((resolve) => { resolveBalance = resolve; })),
      sendBitcoin: jest.fn().mockResolvedValue("f".repeat(64)),
      on: jest.fn(),
      removeListener: jest.fn(),
    };
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Bitcoin" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect Bitcoin wallet" }));
    const sendButton = await screen.findByRole("button", { name: "Review and send BTC" });
    expect(sendButton.disabled).toBe(true);
    await act(async () => resolveBalance({ confirmed: 100000000, unconfirmed: 0, total: 100000000 }));
    await waitFor(() => expect(sendButton.disabled).toBe(false));
  });



  test("supports arrow, Home and End keyboard navigation across wallet tabs", () => {
    render(<App />);
    const evmTab = screen.getByRole("tab", { name: "EVM" });
    const bitcoinTab = screen.getByRole("tab", { name: "Bitcoin" });

    evmTab.focus();
    fireEvent.keyDown(evmTab, { key: "ArrowRight" });
    expect(bitcoinTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(bitcoinTab);

    fireEvent.keyDown(bitcoinTab, { key: "ArrowLeft" });
    expect(evmTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(evmTab);

    fireEvent.keyDown(evmTab, { key: "End" });
    expect(bitcoinTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(bitcoinTab);

    fireEvent.keyDown(bitcoinTab, { key: "Home" });
    expect(evmTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(evmTab);
  });



  test("does not reconnect after the provider disconnects during an account request", async () => {
    let resolveAccounts;
    const provider = createWalletProvider({
      requestHandlers: {
        eth_requestAccounts: () => new Promise((resolve) => { resolveAccounts = resolve; }),
      },
    });
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await waitFor(() => expect(provider.on).toHaveBeenCalledWith("disconnect", expect.any(Function)));

    act(() => provider.emit("disconnect"));
    await act(async () => resolveAccounts([ACCOUNT]));

    expect(screen.queryByText("Wallet connected")).toBeNull();
    expect(screen.getByRole("button", { name: "Connect EVM wallet" })).toBeTruthy();
  });



  test("does not reconnect after the Bitcoin provider disconnects during account approval", async () => {
    let resolveAccounts;
    const address = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
    const listeners = {};
    const provider = {
      requestAccounts: jest.fn(() => new Promise((resolve) => { resolveAccounts = resolve; })),
      getAccounts: jest.fn().mockResolvedValue([address]),
      getNetwork: jest.fn().mockResolvedValue("livenet"),
      getBalance: jest.fn().mockResolvedValue({ confirmed: 100000000, unconfirmed: 0, total: 100000000 }),
      sendBitcoin: jest.fn().mockResolvedValue("a".repeat(64)),
      on: jest.fn((event, listener) => { listeners[event] = listener; }),
      removeListener: jest.fn(),
    };
    window.unisat = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Bitcoin" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect Bitcoin wallet" }));
    await waitFor(() => expect(provider.on).toHaveBeenCalledWith("disconnect", expect.any(Function)));

    act(() => listeners.disconnect());
    await act(async () => resolveAccounts([address]));

    expect(screen.queryByText(/Bitcoin wallet connected/)).toBeNull();
    expect(screen.getByRole("button", { name: "Connect Bitcoin wallet" })).toBeTruthy();
    expect(provider.getBalance).not.toHaveBeenCalled();
  });



  test("clears stale EVM account state when the provider emits an invalid address", async () => {
    const provider = createWalletProvider();
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");

    act(() => provider.emit("accountsChanged", ["not-an-ethereum-address"]));
    expect(screen.queryByText("Wallet connected")).toBeNull();
    expect(screen.getByRole("button", { name: "Connect EVM wallet" })).toBeTruthy();
  });



  test("clears the EVM account error after a valid account event recovers the connection", async () => {
    const provider = createWalletProvider();
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");

    act(() => provider.emit("accountsChanged", ["not-an-ethereum-address"]));
    expect(screen.getByRole("alert").textContent).toContain("valid EVM wallet address");
    act(() => provider.emit("accountsChanged", [ACCOUNT]));
    await screen.findByText("Wallet connected");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("clears the Bitcoin account error after a valid account event recovers the connection", async () => {
    const address = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
    const listeners = {};
    window.unisat = {
      requestAccounts: jest.fn().mockResolvedValue([address]),
      getAccounts: jest.fn().mockResolvedValue([address]),
      getNetwork: jest.fn().mockResolvedValue("livenet"),
      getBalance: jest.fn().mockResolvedValue({ confirmed: 100000000, unconfirmed: 0, total: 100000000 }),
      sendBitcoin: jest.fn().mockResolvedValue("b".repeat(64)),
      on: jest.fn((event, listener) => { listeners[event] = listener; }),
      removeListener: jest.fn(),
    };
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Bitcoin" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect Bitcoin wallet" }));
    await screen.findByText(/Bitcoin wallet connected/);

    act(() => listeners.accountsChanged(["not-a-bitcoin-address"]));
    expect(screen.getByRole("alert")).toBeTruthy();
    act(() => listeners.accountsChanged([address]));
    await screen.findByText(/Bitcoin wallet connected/);
    expect(screen.queryByRole("alert")).toBeNull();
  });



  test("clears an EVM network error when the provider returns to a supported chain", async () => {
    const provider = createWalletProvider();
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");

    act(() => provider.emit("chainChanged", "0x999"));
    expect(screen.getByRole("alert")).toBeTruthy();
    act(() => provider.emit("chainChanged", "0x1"));
    await screen.findByText("Wallet connected");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("clears a Bitcoin network error when the provider returns to a supported network", async () => {
    const address = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
    const listeners = {};
    window.unisat = {
      requestAccounts: jest.fn().mockResolvedValue([address]),
      getAccounts: jest.fn().mockResolvedValue([address]),
      getNetwork: jest.fn().mockResolvedValue("livenet"),
      getBalance: jest.fn().mockResolvedValue({ confirmed: 100000000, unconfirmed: 0, total: 100000000 }),
      sendBitcoin: jest.fn().mockResolvedValue("c".repeat(64)),
      on: jest.fn((event, listener) => { listeners[event] = listener; }),
      removeListener: jest.fn(),
    };
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Bitcoin" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect Bitcoin wallet" }));
    await screen.findByText(/Bitcoin wallet connected/);

    act(() => listeners.networkChanged("unknown-network"));
    expect(screen.getByRole("alert")).toBeTruthy();
    act(() => listeners.networkChanged("livenet"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Connect Bitcoin wallet" })).toBeTruthy();
  });

});
