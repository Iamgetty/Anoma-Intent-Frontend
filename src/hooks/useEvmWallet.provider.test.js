import { getInjectedEvmProvider } from "./useEvmWallet";

describe("getInjectedEvmProvider", () => {
  afterEach(() => {
    delete window.ethereum;
    delete window.phantom;
    delete window.coinbaseWalletExtension;
  });

  test("prefers the standard EIP-1193 window.ethereum provider", () => {
    const standard = { request: jest.fn() };
    const phantom = { request: jest.fn() };
    Object.defineProperty(window, "ethereum", { configurable: true, value: standard });
    Object.defineProperty(window, "phantom", { configurable: true, value: { ethereum: phantom } });
    expect(getInjectedEvmProvider()).toBe(standard);
  });

  test("falls back to Phantom's EVM provider", () => {
    const phantom = { request: jest.fn() };
    Object.defineProperty(window, "phantom", { configurable: true, value: { ethereum: phantom } });
    expect(getInjectedEvmProvider()).toBe(phantom);
  });

  test("falls back to the Coinbase Wallet extension provider", () => {
    const coinbase = { request: jest.fn() };
    Object.defineProperty(window, "coinbaseWalletExtension", { configurable: true, value: coinbase });
    expect(getInjectedEvmProvider()).toBe(coinbase);
  });

  test("ignores injected objects without an EIP-1193 request method", () => {
    Object.defineProperty(window, "ethereum", { configurable: true, value: {} });
    Object.defineProperty(window, "phantom", { configurable: true, value: { ethereum: {} } });
    expect(getInjectedEvmProvider()).toBe(null);
  });
});
