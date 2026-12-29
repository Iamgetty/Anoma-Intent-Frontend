import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { Connection } from "@solana/web3.js";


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
    delete window.unisat;
    delete window.solana;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: jest.fn().mockResolvedValue(undefined) },
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    delete window.ethereum;
    delete window.unisat;
    delete window.solana;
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
    expect(await screen.findByText("Payment status")).toBeTruthy();
    expect(screen.getByText(txid)).toBeTruthy();
  });

  test("opens the Solana wallet panel from network navigation", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Solana" }));
    expect(await screen.findByRole("heading", { name: "Solana connection" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Connect Solana wallet" })).toBeTruthy();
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



  test("clears EVM account errors when the provider disconnects all accounts", async () => {
    const provider = createWalletProvider();
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");
    act(() => provider.emit("accountsChanged", ["not-an-ethereum-address"]));
    expect(screen.getByRole("alert")).toBeTruthy();
    act(() => provider.emit("accountsChanged", []));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("clears Bitcoin account errors when the provider disconnects all accounts", async () => {
    const address = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
    const listeners = {};
    window.unisat = {
      requestAccounts: jest.fn().mockResolvedValue([address]),
      getAccounts: jest.fn().mockResolvedValue([address]),
      getNetwork: jest.fn().mockResolvedValue("livenet"),
      getBalance: jest.fn().mockResolvedValue({ confirmed: 100000000, unconfirmed: 0, total: 100000000 }),
      sendBitcoin: jest.fn().mockResolvedValue("d".repeat(64)),
      on: jest.fn((event, listener) => { listeners[event] = listener; }),
      removeListener: jest.fn(),
    };
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Bitcoin" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect Bitcoin wallet" }));
    await screen.findByText(/Bitcoin wallet connected/);
    act(() => listeners.accountsChanged(["not-a-bitcoin-address"]));
    expect(screen.getByRole("alert")).toBeTruthy();
    act(() => listeners.accountsChanged([]));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("checks Bitcoin confirmation against the transaction's network", async () => {
    const originalFetch = global.fetch;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ confirmed: true, block_height: 900000 }),
    });
    try {
      const address = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
      const recipient = "1BoatSLRHtKNngkdXEeobR76b53LETtpyT";
      const txid = "c".repeat(64);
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
      await screen.findByText(/Bitcoin wallet connected/);

      fireEvent.change(screen.getByLabelText("Bitcoin recipient address"), { target: { value: recipient } });
      fireEvent.change(screen.getByLabelText("Bitcoin amount"), { target: { value: "0.001" } });
      fireEvent.click(screen.getByRole("button", { name: "Review and send BTC" }));
      await screen.findByText("Payment status");

      fireEvent.click(screen.getByRole("button", { name: "Check confirmation" }));
      expect(await screen.findByText("Confirmed on Bitcoin network · block 900000")).toBeTruthy();
      expect(global.fetch).toHaveBeenCalledWith(
        `https://mempool.space/api/tx/${txid}/status`,
        expect.objectContaining({ method: "GET" })
      );
    } finally {
      global.fetch = originalFetch;
    }
  });

  test("copies the full connected Solana address", async () => {
    const address = "11111111111111111111111111111111";
    jest.spyOn(Connection.prototype, "getBalance").mockResolvedValue(1000000000);
    window.solana = {
      network: "mainnet-beta",
      connect: jest.fn().mockResolvedValue({ publicKey: { toBase58: () => address } }),
      on: jest.fn(),
      removeListener: jest.fn(),
    };
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Solana" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect Solana wallet" }));
    expect(await screen.findByText(/Solana wallet connected/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Copy address" }));
    expect(await screen.findByText("Solana address copied.")).toBeTruthy();
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(address);
  });

  test("ignores an old Bitcoin confirmation response after reconnecting", async () => {
    const originalFetch = global.fetch;
    let resolveOldStatus;
    global.fetch = jest.fn(() => new Promise((resolve) => {
      resolveOldStatus = resolve;
    }));
    try {
      const address = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
      const recipient = "1BoatSLRHtKNngkdXEeobR76b53LETtpyT";
      const firstTxid = "d".repeat(64);
      const secondTxid = "e".repeat(64);
      const provider = {
        requestAccounts: jest.fn().mockResolvedValue([address]),
        getAccounts: jest.fn().mockResolvedValue([address]),
        getNetwork: jest.fn().mockResolvedValue("livenet"),
        getBalance: jest.fn().mockResolvedValue({ confirmed: 100000000, unconfirmed: 0, total: 100000000 }),
        sendBitcoin: jest.fn().mockResolvedValueOnce(firstTxid).mockResolvedValueOnce(secondTxid),
        on: jest.fn(),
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
      await screen.findByText(firstTxid);
      fireEvent.click(screen.getByRole("button", { name: "Check confirmation" }));
      await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));

      fireEvent.click(screen.getByRole("button", { name: "Disconnect this app" }));
      fireEvent.click(screen.getByRole("button", { name: "Connect Bitcoin wallet" }));
      await screen.findByText(/Bitcoin wallet connected/);
      fireEvent.change(screen.getByLabelText("Bitcoin recipient address"), { target: { value: recipient } });
      fireEvent.change(screen.getByLabelText("Bitcoin amount"), { target: { value: "0.002" } });
      fireEvent.click(screen.getByRole("button", { name: "Review and send BTC" }));
      await screen.findByText(secondTxid);

      await act(async () => {
        resolveOldStatus({
          ok: true,
          json: async () => ({ confirmed: true, block_height: 900001 }),
        });
      });

      expect(screen.getByText("Wallet returned a transaction ID. Confirmation has not been checked.")).toBeTruthy();
      expect(screen.getByText(secondTxid)).toBeTruthy();
    } finally {
      global.fetch = originalFetch;
    }
  });

  test("ignores an old EVM receipt after disconnect and reconnect", async () => {
    const provider = createWalletProvider();
    const originalRequest = provider.request;
    let resolveOldReceipt;
    provider.request = jest.fn(async (request) => {
      if (request.method === "eth_getTransactionReceipt") {
        return new Promise((resolve) => {
          resolveOldReceipt = resolve;
        });
      }
      return originalRequest(request);
    });
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");

    fireEvent.change(screen.getByLabelText("Recipient address"), { target: { value: RECIPIENT } });
    fireEvent.change(screen.getByLabelText("Native amount"), { target: { value: "0.1" } });
    fireEvent.click(screen.getByRole("button", { name: "Review and send" }));
    await screen.findByText(/Submitted; confirmation not yet checked/);
    fireEvent.click(screen.getByRole("button", { name: "Check confirmation" }));
    await waitFor(() => expect(resolveOldReceipt).toBeDefined());

    fireEvent.click(screen.getByRole("button", { name: "Disconnect this app" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");
    fireEvent.change(screen.getByLabelText("Recipient address"), { target: { value: RECIPIENT } });
    fireEvent.change(screen.getByLabelText("Native amount"), { target: { value: "0.2" } });
    fireEvent.click(screen.getByRole("button", { name: "Review and send" }));
    await screen.findByText(/Submitted; confirmation not yet checked/);

    await act(async () => {
      resolveOldReceipt({ status: "0x1", blockNumber: "0x10", transactionHash: HASH });
    });

    expect(screen.getByText(/Submitted; confirmation not yet checked/)).toBeTruthy();
  });

  test("ignores a late Bitcoin wallet response after disconnect and reconnect", async () => {
    const address = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
    const recipient = "1BoatSLRHtKNngkdXEeobR76b53LETtpyT";
    const firstTxid = "f".repeat(64);
    const secondTxid = "9".repeat(64);
    let resolveOldSend;
    const provider = {
      requestAccounts: jest.fn().mockResolvedValue([address]),
      getAccounts: jest.fn().mockResolvedValue([address]),
      getNetwork: jest.fn().mockResolvedValue("livenet"),
      getBalance: jest.fn().mockResolvedValue({ confirmed: 100000000, unconfirmed: 0, total: 100000000 }),
      sendBitcoin: jest.fn()
        .mockImplementationOnce(() => new Promise((resolve) => { resolveOldSend = resolve; }))
        .mockResolvedValueOnce(secondTxid),
      on: jest.fn(),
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
    await waitFor(() => expect(provider.sendBitcoin).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "Disconnect this app" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect Bitcoin wallet" }));
    await screen.findByText(/Bitcoin wallet connected/);
    fireEvent.change(screen.getByLabelText("Bitcoin recipient address"), { target: { value: recipient } });
    fireEvent.change(screen.getByLabelText("Bitcoin amount"), { target: { value: "0.002" } });
    fireEvent.click(screen.getByRole("button", { name: "Review and send BTC" }));
    expect(await screen.findByText(secondTxid)).toBeTruthy();

    await act(async () => {
      resolveOldSend(firstTxid);
    });

    expect(screen.getByText(secondTxid)).toBeTruthy();
    expect(screen.queryByText(firstTxid)).toBeNull();
  });

  test("ignores a late EVM send response after disconnect and reconnect", async () => {
    const provider = createWalletProvider();
    const originalRequest = provider.request;
    const firstHash = `0x${"b".repeat(64)}`;
    const secondHash = `0x${"c".repeat(64)}`;
    let sendCount = 0;
    let resolveOldSend;
    provider.request = jest.fn(async (request) => {
      if (request.method === "eth_sendTransaction") {
        sendCount += 1;
        if (sendCount === 1) {
          return new Promise((resolve) => { resolveOldSend = resolve; });
        }
        return secondHash;
      }
      return originalRequest(request);
    });
    window.ethereum = provider;
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");

    fireEvent.change(screen.getByLabelText("Recipient address"), { target: { value: RECIPIENT } });
    fireEvent.change(screen.getByLabelText("Native amount"), { target: { value: "0.1" } });
    fireEvent.click(screen.getByRole("button", { name: "Review and send" }));
    await waitFor(() => expect(sendCount).toBe(1));

    fireEvent.click(screen.getByRole("button", { name: "Disconnect this app" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect EVM wallet" }));
    await screen.findByText("Wallet connected");
    fireEvent.change(screen.getByLabelText("Recipient address"), { target: { value: RECIPIENT } });
    fireEvent.change(screen.getByLabelText("Native amount"), { target: { value: "0.2" } });
    fireEvent.click(screen.getByRole("button", { name: "Review and send" }));
    expect(await screen.findByText(secondHash)).toBeTruthy();

    await act(async () => {
      resolveOldSend(firstHash);
    });

    expect(screen.getByText(secondHash)).toBeTruthy();
    expect(screen.queryByText(firstHash)).toBeNull();
  });

});
