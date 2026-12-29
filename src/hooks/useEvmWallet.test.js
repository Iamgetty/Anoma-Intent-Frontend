import { act, renderHook } from "@testing-library/react";
import useEvmWallet from "./useEvmWallet";

describe("useEvmWallet connection lifecycle", () => {
  afterEach(() => {
    delete window.ethereum;
    delete window.phantom;
    delete window.coinbaseWalletExtension;
  });

  test("does not restore an EVM connection when account approval resolves after disconnect", async () => {
    let resolveAccounts;
    const provider = {
      request: jest.fn(({ method }) => {
        if (method === "eth_requestAccounts") {
          return new Promise((resolve) => { resolveAccounts = resolve; });
        }
        return Promise.resolve(null);
      }),
      on: jest.fn(),
      removeListener: jest.fn(),
    };
    window.ethereum = provider;
    const { result } = renderHook(() => useEvmWallet());
    let connectionPromise;

    act(() => {
      connectionPromise = result.current.connect();
    });
    expect(result.current.isConnecting).toBe(true);

    act(() => {
      result.current.disconnect();
      resolveAccounts(["0x1111111111111111111111111111111111111111"]);
    });
    await act(async () => {
      await connectionPromise;
    });

    expect(result.current.isConnected).toBe(false);
    expect(result.current.account).toBe("");
    expect(result.current.chain).toBe(null);
    expect(result.current.balance).toBe(null);
    expect(result.current.isConnecting).toBe(false);
  });
});
