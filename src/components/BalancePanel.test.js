import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import BalancePanel from "./BalancePanel";
import { createPortfolioCsv, downloadPortfolioCsv } from "../domain/portfolioExport";

jest.mock("../domain/portfolioExport", () => ({
  createPortfolioCsv: jest.fn(() => "portfolio-csv"),
  downloadPortfolioCsv: jest.fn(),
}));

describe("BalancePanel", () => {
  beforeEach(() => jest.clearAllMocks());
  const tokenLogos = { ETH: "/eth.png" };

  test("renders known market estimates with an approximation marker", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: 2 } }}
        prices={{ ethereum: { usd: 3000 } }}
        tokenLogos={tokenLogos}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByText("≈ $6000.00")).toBeTruthy();
    expect(screen.getByLabelText("ETH balance")).toBeTruthy();
  });

  test("does not treat inherited object properties as token logo URLs", () => {
    const balances = JSON.parse('{"constructor":"1","__proto__":"2"}');
    const { container } = render(
      <BalancePanel
        balance={{ balances }}
        prices={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByLabelText("constructor balance")).toBeTruthy();
    expect(screen.getByLabelText("__proto__ balance")).toBeTruthy();
    expect(container.querySelectorAll("img")).toHaveLength(0);
  });

  test("keeps loaded balances visible and labels them after a refresh error", () => {
    render(
      <BalancePanel
        balance={{ user: "alice", balances: { ETH: "2" } }}
        prices={{ ethereum: { usd: 3000 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
        error="Balance service unavailable"
        onRetry={jest.fn()}
      />
    );
    expect(screen.getByLabelText("ETH balance")).toBeTruthy();
    expect(screen.getByText("Showing the last successfully loaded balances.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry balance loading" })).toBeTruthy();
  });

  test("does not invent a valuation when the quote is unavailable", () => {
    render(
      <BalancePanel
        balance={{ balances: { XAN: 10 } }}
        prices={{}}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByText("Price unavailable")).toBeTruthy();
  });

  test("exports only the currently visible portfolio rows", () => {
    createPortfolioCsv.mockReturnValueOnce("portfolio-csv");
    render(
      <BalancePanel
        balance={{ balances: { ETH: "2", XAN: "5" } }}
        prices={{ ethereum: { usd: 3000 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Search portfolio assets" }), { target: { value: "ethereum" } });
    fireEvent.click(screen.getByRole("button", { name: "Export visible assets (CSV)" }));
    expect(createPortfolioCsv).toHaveBeenCalledWith([
      expect.objectContaining({ symbol: "ETH", amount: "2" }),
    ]);
    expect(downloadPortfolioCsv).toHaveBeenCalledWith("portfolio-csv");
  });

  test("shows a safe fallback when portfolio export rejects with a non-Error value", () => {
    downloadPortfolioCsv.mockImplementationOnce(() => { throw null; });
    render(
      <BalancePanel
        balance={{ balances: { ETH: "1" } }}
        prices={{}}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Export visible assets (CSV)" }));
    expect(screen.getByRole("alert").textContent).toContain("Unable to export portfolio.");
  });

  test("delegates the demo-funds action", () => {
    const onRequestDemoFunds = jest.fn();
    render(
      <BalancePanel
        balance={{ balances: {} }}
        prices={{}}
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
        prices={{ ethereum: { usd: 1 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByText("≈ $1.01")).toBeTruthy();
  });

  test("searches registered asset names in addition to symbols", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "2", BTC: "1", XAN: "100" } }}
        prices={{ ethereum: { usd: 3000 }, bitcoin: { usd: 60000 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    const search = screen.getByRole("searchbox", { name: "Search portfolio assets" });
    fireEvent.change(search, { target: { value: "ethereum" } });
    expect(screen.getByLabelText("ETH balance")).toBeTruthy();
    expect(screen.queryByLabelText("BTC balance")).toBeNull();
    fireEvent.change(search, { target: { value: "anoma" } });
    expect(screen.queryByLabelText("XAN balance")).toBeTruthy();
    expect(screen.queryByLabelText("ETH balance")).toBeNull();
  });

  test("resets search, sorting, zero hiding and valuation filters together", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "2", BTC: "1", XAN: "5", USDT: "0" } }}
        prices={{ ethereum: { usd: 3000 }, bitcoin: { usd: 60000 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Search portfolio assets" }), { target: { value: "eth" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Sort portfolio assets" }), { target: { value: "value" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Hide zero balances" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Filter by valuation status" }), { target: { value: "priced" } });
    expect(screen.getByRole("button", { name: "Reset portfolio filters" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reset portfolio filters" }));
    expect(screen.getByRole("searchbox", { name: "Search portfolio assets" }).value).toBe("");
    expect(screen.getByRole("combobox", { name: "Sort portfolio assets" }).value).toBe("symbol");
    expect(screen.getByRole("checkbox", { name: "Hide zero balances" }).checked).toBe(false);
    expect(screen.getByRole("combobox", { name: "Filter by valuation status" }).value).toBe("all");
    expect(screen.getByText((_, element) => element?.textContent === "Showing 4 of 4 holdings")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Reset portfolio filters" })).toBeNull();
  });

  test("announces the number of visible holdings after filters are applied", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "2", BTC: "1", XAN: "5", USDT: "0" } }}
        prices={{ ethereum: { usd: 3000 }, bitcoin: { usd: 60000 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByText((_, element) => element?.textContent === "Showing 4 of 4 holdings")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search portfolio assets" }), { target: { value: "ethereum" } });
    expect(screen.getByText((_, element) => element?.textContent === "Showing 1 of 4 holdings")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search portfolio assets" }), { target: { value: "" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Hide zero balances" }));
    expect(screen.getByText((_, element) => element?.textContent === "Showing 3 of 4 holdings")).toBeTruthy();
  });

  test("filters portfolio assets by symbol without hiding unpriced holdings permanently", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "2", BTC: "1", XAN: "100" } }}
        prices={{ ethereum: { usd: 3000 }, bitcoin: { usd: 60000 } }}

        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Search portfolio assets" }), { target: { value: "xan" } });
    expect(screen.getByLabelText("XAN balance")).toBeTruthy();
    expect(screen.queryByLabelText("ETH balance")).toBeNull();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search portfolio assets" }), { target: { value: "" } });
    expect(screen.getByLabelText("ETH balance")).toBeTruthy();
    expect(screen.getByLabelText("XAN balance")).toBeTruthy();
  });

  test("explains when the selected valuation filter has no matching holdings", () => {
    render(
      <BalancePanel
        balance={{ balances: { XAN: "5" } }}
        prices={{}}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Filter by valuation status" }), { target: { value: "priced" } });
    expect(screen.getByText("No holdings match the selected filters.").textContent).toBe("No holdings match the selected filters.");
  });

  test("filters portfolio holdings by valuation status and exports only those rows", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "1", XAN: "5", BTC: "-1" } }}
        prices={{ ethereum: { usd: 3000 }, bitcoin: { usd: 60000 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    const filter = screen.getByRole("combobox", { name: "Filter by valuation status" });
    expect(screen.getByRole("option", { name: "All holdings (3)" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Priced only (1)" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Unpriced only (1)" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Invalid balances only (1)" })).toBeTruthy();
    fireEvent.change(filter, { target: { value: "priced" } });
    expect(screen.getByLabelText("ETH balance")).toBeTruthy();
    expect(screen.queryByLabelText("XAN balance")).toBeNull();
    expect(screen.queryByLabelText("BTC balance")).toBeNull();
    fireEvent.change(filter, { target: { value: "unpriced" } });
    expect(screen.getByLabelText("XAN balance")).toBeTruthy();
    expect(screen.queryByLabelText("ETH balance")).toBeNull();
    fireEvent.change(filter, { target: { value: "invalid" } });
    expect(screen.getByLabelText("BTC balance")).toBeTruthy();
    expect(screen.queryByLabelText("XAN balance")).toBeNull();
    fireEvent.change(filter, { target: { value: "all" } });
    expect(screen.getByLabelText("ETH balance")).toBeTruthy();
    expect(screen.getByLabelText("XAN balance")).toBeTruthy();
    expect(screen.getByLabelText("BTC balance")).toBeTruthy();
  });

  test("clears portfolio search and restores all matching holdings", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "2", BTC: "1", XAN: "100" } }}
        prices={{ ethereum: { usd: 3000 }, bitcoin: { usd: 60000 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    const search = screen.getByRole("searchbox", { name: "Search portfolio assets" });
    fireEvent.change(search, { target: { value: "eth" } });
    expect(screen.getByLabelText("ETH balance")).toBeTruthy();
    expect(screen.queryByLabelText("BTC balance")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Clear portfolio search" }));
    expect(search.value).toBe("");
    expect(screen.getByLabelText("ETH balance")).toBeTruthy();
    expect(screen.getByLabelText("BTC balance")).toBeTruthy();
    expect(screen.getByLabelText("XAN balance")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clear portfolio search" })).toBeNull();
  });

  test("sorts registered holdings by asset display name", () => {
    const { container } = render(
      <BalancePanel
        balance={{ balances: { ETH: "2", BTC: "1", USDT: "10", XAN: "5" } }}
        prices={{ ethereum: { usd: 3000 }, bitcoin: { usd: 60000 }, tether: { usd: 1 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Sort portfolio assets" }), { target: { value: "name" } });
    const symbols = Array.from(container.querySelectorAll('[aria-label$=" balance"]')).map((node) => node.getAttribute("aria-label"));
    expect(symbols).toEqual(["XAN balance", "BTC balance", "ETH balance", "USDT balance"]);
  });

  test("sorts assets by exact USD value while keeping unpriced assets last", () => {
    const { container } = render(
      <BalancePanel
        balance={{ balances: { ETH: "2", BTC: "1", XAN: "100" } }}
        prices={{ ethereum: { usd: 3000 }, bitcoin: { usd: 60000 } }}

        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Sort portfolio assets" }), { target: { value: "value" } });
    const symbols = Array.from(container.querySelectorAll('[aria-label$=" balance"]')).map((node) => node.getAttribute("aria-label"));
    expect(symbols).toEqual(["BTC balance", "ETH balance", "XAN balance"]);
  });

  test("sorts priced assets by largest exact portfolio allocation", () => {
    const { container } = render(
      <BalancePanel
        balance={{ balances: { ETH: "2", USDT: "10", BTC: "1" } }}
        prices={{ ethereum: { usd: 3000 }, tether: { usd: 1 }, bitcoin: { usd: 100 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Sort portfolio assets" }), { target: { value: "allocation" } });
    const symbols = Array.from(container.querySelectorAll('[aria-label$=" balance"]')).map((node) => node.getAttribute("aria-label"));
    expect(symbols).toEqual(["ETH balance", "BTC balance", "USDT balance"]);
  });

  test("hides exact zero balances only when the user enables the toggle", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "0.000", BTC: "0.01", XAN: "5" } }}
        prices={{ ethereum: { usd: 3000 }, bitcoin: { usd: 60000 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByLabelText("ETH balance")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: "Hide zero balances" }));
    expect(screen.queryByLabelText("ETH balance")).toBeNull();
    expect(screen.getByLabelText("BTC balance")).toBeTruthy();
    expect(screen.getByLabelText("XAN balance")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: "Hide zero balances" }));
    expect(screen.getByLabelText("ETH balance")).toBeTruthy();
  });

  test("shows a recoverable error state when balances fail", () => {
    const onRetry = jest.fn();
    render(
      <BalancePanel
        balance={null}
        prices={{}}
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

  test("does not render malformed or negative wallet amounts as valid balances", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "-2", BTC: "1e9", USDC: "not-a-number" } }}
        prices={{ ethereum: { usd: 3000 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getAllByRole("alert")).toHaveLength(3);
    expect(screen.queryByText("≈ $-6000.00")).toBeNull();
  });

  test("preserves exact decimal precision for large and fractional balances", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "9007199254740993.123456789" } }}
        prices={{ ethereum: { usd: 0 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByText("9007199254740993.123456789")).toBeTruthy();
    expect(screen.getByText("≈ $0.00")).toBeTruthy();
  });

  test("disables demo funding while pending and announces faucet failures", () => {
    const onRequestDemoFunds = jest.fn();
    const { rerender } = render(
      <BalancePanel
        balance={{ balances: {} }}
        prices={{}}
        tokenLogos={{}}
        onRequestDemoFunds={onRequestDemoFunds}
        faucetPending
      />
    );
    const button = screen.getByRole("button", { name: "Requesting…" });
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(onRequestDemoFunds).not.toHaveBeenCalled();

    rerender(
      <BalancePanel
        balance={{ balances: {} }}
        prices={{}}
        tokenLogos={{}}
        onRequestDemoFunds={onRequestDemoFunds}
        faucetError="Demo faucet unavailable"
      />
    );
    expect(screen.getByRole("alert").textContent).toContain("Demo faucet unavailable");
  });

  test("shows an exact total when every asset has a valid market quote", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "2", USDT: "10" } }}
        prices={{ ethereum: { usd: 3000 }, tether: { usd: 1 } }}

        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByText("Estimated portfolio value")).toBeTruthy();
    expect(screen.getByText("$6010.00 USD")).toBeTruthy();
  });

  test("summarizes the largest priced holding in the portfolio", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "2", BTC: "1", USDT: "10" } }}
        prices={{ ethereum: { usd: 3000 }, bitcoin: { usd: 100 }, tether: { usd: 1 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByText("Largest priced holding: ETH (98.20%)")).toBeTruthy();
  });

  test("labels totals as partial when an asset has no quote", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "1", XAN: "50" } }}
        prices={{ ethereum: { usd: 2500 } }}

        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByText("Estimated value of priced assets")).toBeTruthy();
    expect(screen.getByText("$2500.00 USD")).toBeTruthy();
    expect(screen.getByText(/Partial estimate\. Unpriced: XAN/)).toBeTruthy();
  });

  test("preserves and labels last-known estimates when a market refresh fails", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "1" } }}
        prices={{ ethereum: { usd: 3000 } }}
        pricesError="Price provider temporarily unavailable"
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.getByText("≈ $3000.00")).toBeTruthy();
    expect(screen.getByText("Showing the last successful prices; estimates may be out of date.")).toBeTruthy();
  });

  test("surfaces market feed failures with an explicit retry action", () => {
    const onRetry = jest.fn();
    render(
      <BalancePanel
        balance={{ balances: { ETH: "1" } }}
        prices={{}}
        pricesError="Price provider offline"
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
        onRetryPrices={onRetry}
      />
    );
    expect(screen.getByRole("alert").textContent).toContain("Price provider offline");
    fireEvent.click(screen.getByRole("button", { name: "Retry market data" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("allows a manual balance refresh while loaded balances are healthy", () => {
    const onRetry = jest.fn();
    render(
      <BalancePanel
        balance={{ user: "alice", balances: { ETH: "1" } }}
        prices={{}}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
        onRetry={onRetry}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Refresh balances" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("allows a manual market data refresh while the feed is healthy", () => {
    const onRetryPrices = jest.fn();
    render(
      <BalancePanel
        balance={{ balances: { ETH: "1" } }}
        prices={{ ethereum: { usd: 3000 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
        onRetryPrices={onRetryPrices}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Refresh market data" }));
    expect(onRetryPrices).toHaveBeenCalledTimes(1);
  });

  test("omits an out-of-range market fetch timestamp instead of crashing", () => {
    render(
      <BalancePanel
        balance={{ balances: { ETH: "1" } }}
        prices={{ ethereum: { usd: 3000 } }}
        pricesFetchedAt={Number.MAX_VALUE}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    expect(screen.queryByText(/Market feed last fetched:/)).toBeNull();
    expect(screen.getByLabelText("ETH balance")).toBeTruthy();
  });

  test("labels the local time the market feed was last fetched", () => {
    const fetchedAt = Date.parse("2026-12-24T06:30:00.000Z");
    render(
      <BalancePanel
        balance={{ balances: { ETH: "1" } }}
        prices={{ ethereum: { usd: 3000 } }}
        pricesFetchedAt={fetchedAt}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    const timestamp = screen.getByText(new Date(fetchedAt).toLocaleString());
    expect(timestamp.tagName).toBe("TIME");
    expect(timestamp.getAttribute("datetime")).toBe("2026-12-24T06:30:00.000Z");
    expect(timestamp.parentElement.textContent).toContain("Market feed last fetched:");
  });

  test("resets portfolio filters when the selected account changes", () => {
    const { rerender } = render(
      <BalancePanel
        accountId="alice"
        balance={{ user: "alice", balances: { ETH: "2", BTC: "1", XAN: "5", USDT: "0" } }}
        prices={{ ethereum: { usd: 3000 }, bitcoin: { usd: 60000 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Search portfolio assets" }), { target: { value: "ethereum" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Sort portfolio assets" }), { target: { value: "value" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Hide zero balances" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Filter by valuation status" }), { target: { value: "priced" } });

    rerender(
      <BalancePanel
        accountId="bob"
        balance={{ user: "bob", balances: { BTC: "3" } }}
        prices={{ bitcoin: { usd: 60000 } }}
        tokenLogos={{}}
        onRequestDemoFunds={jest.fn()}
      />
    );

    expect(screen.getByRole("searchbox", { name: "Search portfolio assets" }).value).toBe("");
    expect(screen.getByRole("combobox", { name: "Sort portfolio assets" }).value).toBe("symbol");
    expect(screen.getByRole("checkbox", { name: "Hide zero balances" }).checked).toBe(false);
    expect(screen.getByRole("combobox", { name: "Filter by valuation status" }).value).toBe("all");
    expect(screen.getByLabelText("BTC balance")).toBeTruthy();
  });


  test("limits the portfolio search input length", () => {
    render(<BalancePanel balance={{ user: "alice", balances: { ETH: "1" } }} prices={{}} tokenLogos={{}} />);
    expect(screen.getByRole("searchbox", { name: "Search portfolio assets" }).maxLength).toBe(256);
  });

});
