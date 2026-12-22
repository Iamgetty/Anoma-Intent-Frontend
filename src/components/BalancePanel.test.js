import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import BalancePanel from "./BalancePanel";

describe("BalancePanel", () => {
  const tokenLogos = { ETH: "/eth.png" };

  test("renders known market estimates with an approximation marker", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: 2 } }}
        getPriceUSD={() => 3000}
        tokenLogos={tokenLogos}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByText("≈ $6000.00")).toBeTruthy();
    expect(screen.getByLabelText("ETH balance")).toBeTruthy();
  });

  test("does not invent a valuation when the quote is unavailable", () => {
    render(
      <BalancePanel
        balance={{ balances: { XAN: 10 } }}
        getPriceUSD={() => null}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByText("Price unavailable")).toBeTruthy();
  });

  test("delegates the demo-funds action", () => {
    const onRequestDemoFunds = jest.fn();
    render(
      <BalancePanel
        balance={{ balances: {} }}
        getPriceUSD={() => null}
        tokenLogos={{}}
        onRequestDemoFunds={onRequestDemoFunds}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Request demo funds" }));
    expect(onRequestDemoFunds).toHaveBeenCalledTimes(1);
  });

  test("rounds market estimates with exact base-10 arithmetic", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "1.005" } }}
        getPriceUSD={() => 1}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByText("≈ $1.01")).toBeTruthy();
  });

  test("shows a recoverable error state when balances fail", () => {
    const onRetry = jest.fn();
    render(
      <BalancePanel
        balance={null}
        getPriceUSD={() => null}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
        error="Network unavailable"
        onRetry={onRetry}
      />
    );
    expect(screen.getByRole("alert").textContent).toContain("Network unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Retry balance loading" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
