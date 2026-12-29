import React from "react";
import { render, screen } from "@testing-library/react";
import EvmWalletPanel from "./EvmWalletPanel";
import useEvmWallet from "../hooks/useEvmWallet";

jest.mock("../hooks/useEvmWallet");

describe("EVM wallet network selector", () => {
  beforeEach(() => {
    useEvmWallet.mockReturnValue({
      isConnected: false,
      hasProvider: true,
      isConnecting: true,
      isSwitchingNetwork: false,
      supportedChains: [{ chainId: 1, name: "Ethereum" }],
      chain: null,
      error: "",
      connect: jest.fn(),
      disconnect: jest.fn(),
      switchNetwork: jest.fn(),
      refreshBalance: jest.fn(),
      refreshTransactionStatus: jest.fn(),
      send: jest.fn(),
    });
  });

  test("disables network switching until the initial wallet connection settles", () => {
    render(<EvmWalletPanel />);
    expect(screen.getByLabelText("EVM network").disabled).toBe(true);
  });

  test("allows network selection after connection attempts have settled", () => {
    useEvmWallet.mockReturnValue({
      ...useEvmWallet(),
      isConnecting: false,
    });
    render(<EvmWalletPanel />);
    expect(screen.getByLabelText("EVM network").disabled).toBe(false);
  });
});
