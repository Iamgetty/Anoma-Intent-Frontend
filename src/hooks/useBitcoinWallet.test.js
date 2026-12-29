import { act, renderHook } from "@testing-library/react";
import useBitcoinWallet from "./useBitcoinWallet";

const ADDRESS = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";

describe("useBitcoinWallet connection lifecycle", () => {
  afterEach(() => {
    delete window.unisat;
  });

  test("does not restore a Bitcoin connection when approval resolves after disconnect", async () => {
    let resolveAccounts;
    const provider = {
      requestAccounts: jest.fn(() => new Promise((resolve) => { resolveAccounts = resolve; })),
      getNetwork: jest.fn().mockResolvedValue("livenet"),
      getAccounts: jest.fn().mockResolvedValue([ADDRESS]),
      getBalance: jest.fn().mockResolvedValue({
        confirmed: 100000000,
        unconfirmed: 0,
        total: 100000000,
      }),
      on: jest.fn(),
      removeListener: jest.fn(),
    };
    window.unisat = provider;
    const { result } = renderHook(() => useBitcoinWallet());
    let connectionPromise;

    act(() => {
      connectionPromise = result.current.connect();
    });
    expect(result.current.isConnecting).toBe(true);

    act(() => {
      result.current.disconnect();
      resolveAccounts([ADDRESS]);
    });
    await act(async () => {
      await connectionPromise;
    });

    expect(result.current.isConnected).toBe(false);
    expect(result.current.account).toBe("");
    expect(result.current.balance).toBe(null);
    expect(result.current.isConnecting).toBe(false);
  });
});
