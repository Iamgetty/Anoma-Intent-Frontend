import { buildPortfolioAssetView, getPortfolioStatusCounts } from "./portfolioView";

describe("buildPortfolioAssetView", () => {
  const assets = [
    { symbol: "ETH", amount: "2", valueUsd: "6000", allocationPercent: "28.57" },
    { symbol: "BTC", amount: "0.5", valueUsd: "15000", allocationPercent: "71.43" },
    { symbol: "XAN", amount: "100", valueUsd: null, allocationPercent: null },
    { symbol: "USDC", amount: null, valueUsd: null, allocationPercent: null },
  ];

  test("filters symbols case-insensitively without mutating input", () => {
    const original = [...assets];
    expect(buildPortfolioAssetView(assets, "us").map((asset) => asset.symbol)).toEqual(["USDC"]);
    expect(assets).toEqual(original);
  });

  test("searches by registered asset name as well as symbol", () => {
    expect(buildPortfolioAssetView(assets, "ethereum").map((asset) => asset.symbol)).toEqual(["ETH"]);
    expect(buildPortfolioAssetView(assets, "bitcoin").map((asset) => asset.symbol)).toEqual(["BTC"]);
    expect(buildPortfolioAssetView(assets, "tether")).toEqual([]);
  });

  test("keeps unknown asset symbols searchable by their symbol", () => {
    expect(buildPortfolioAssetView(assets, "xan").map((asset) => asset.symbol)).toEqual(["XAN"]);
  });

  test("sorts alphabetically by default", () => {
    expect(buildPortfolioAssetView(assets).map((asset) => asset.symbol)).toEqual(["BTC", "ETH", "USDC", "XAN"]);
  });

  test("sorts registered assets by display name with symbol fallback", () => {
    expect(buildPortfolioAssetView(assets, "", "name").map((asset) => asset.symbol))
      .toEqual(["XAN", "BTC", "ETH", "USDC"]);
  });

  test("sorts balances numerically with invalid values last", () => {
    expect(buildPortfolioAssetView(assets, "", "balance").map((asset) => asset.symbol)).toEqual(["XAN", "ETH", "BTC", "USDC"]);
  });

  test("sorts priced values numerically and keeps unpriced assets visible", () => {
    expect(buildPortfolioAssetView(assets, "", "value").map((asset) => asset.symbol)).toEqual(["BTC", "ETH", "XAN", "USDC"]);
  });

  test("sorts exact portfolio allocation percentages and keeps unavailable rows last", () => {
    expect(buildPortfolioAssetView(assets, "", "allocation").map((asset) => asset.symbol))
      .toEqual(["BTC", "ETH", "XAN", "USDC"]);
  });

  test("sorts equal allocations stably without mutating source records", () => {
    const equal = [
      { symbol: "ETH", amount: "1", valueUsd: "10", allocationPercent: "50" },
      { symbol: "BTC", amount: "1", valueUsd: "10", allocationPercent: "50" },
      { symbol: "XAN", amount: "1", valueUsd: null, allocationPercent: null },
    ];
    expect(buildPortfolioAssetView(equal, "", "allocation").map((asset) => asset.symbol))
      .toEqual(["ETH", "BTC", "XAN"]);
    expect(equal.map((asset) => asset.symbol)).toEqual(["ETH", "BTC", "XAN"]);
  });

  test("counts all, priced, unpriced and invalid portfolio rows", () => {
    expect(getPortfolioStatusCounts([
      { symbol: "ETH", amount: "1", priceUsd: "10", valueUsd: "10" },
      { symbol: "XAN", amount: "2", priceUsd: null, valueUsd: null },
      { symbol: "BAD", amount: null, priceUsd: null, valueUsd: null },
    ])).toEqual({ all: 3, priced: 1, unpriced: 1, invalid: 1 });
    expect(getPortfolioStatusCounts(null)).toEqual({ all: 0, priced: 0, unpriced: 0, invalid: 0 });
  });

  test("filters holdings by priced, unpriced and invalid valuation status", () => {
    const mixed = [
      { symbol: "ETH", amount: "1", priceUsd: "10", valueUsd: "10" },
      { symbol: "XAN", amount: "2", priceUsd: null, valueUsd: null },
      { symbol: "BAD", amount: null, priceUsd: null, valueUsd: null },
    ];
    expect(buildPortfolioAssetView(mixed, "", "symbol", false, "priced").map((asset) => asset.symbol))
      .toEqual(["ETH"]);
    expect(buildPortfolioAssetView(mixed, "", "symbol", false, "unpriced").map((asset) => asset.symbol))
      .toEqual(["XAN"]);
    expect(buildPortfolioAssetView(mixed, "", "symbol", false, "invalid").map((asset) => asset.symbol))
      .toEqual(["BAD"]);
    expect(buildPortfolioAssetView(mixed).map((asset) => asset.symbol))
      .toEqual(["BAD", "ETH", "XAN"]);
  });

  test("combines valuation filtering with search, sorting and zero hiding", () => {
    const mixed = [
      { symbol: "ETH", amount: "0", priceUsd: "10", valueUsd: "0" },
      { symbol: "BTC", amount: "1", priceUsd: "100", valueUsd: "100" },
      { symbol: "XAN", amount: "2", priceUsd: null, valueUsd: null },
    ];
    expect(buildPortfolioAssetView(mixed, "b", "value", true, "priced").map((asset) => asset.symbol))
      .toEqual(["BTC"]);
  });

  test("hides exact zero balances while preserving non-zero and invalid rows", () => {
    const withZero = [
      { symbol: "ETH", amount: "0.000", valueUsd: "0" },
      { symbol: "BTC", amount: "0.01", valueUsd: "500" },
      { symbol: "XAN", amount: null, valueUsd: null },
    ];
    expect(buildPortfolioAssetView(withZero, "", "symbol", true).map((asset) => asset.symbol))
      .toEqual(["BTC", "XAN"]);
    expect(buildPortfolioAssetView(withZero).map((asset) => asset.symbol))
      .toEqual(["BTC", "ETH", "XAN"]);
  });

  test("keeps malformed decimal rows visible without crashing filters or sorting", () => {
    const malformed = [
      { symbol: "BAD", amount: "NaN", priceUsd: "1", valueUsd: "1", allocationPercent: "1" },
      { symbol: "ETH", amount: "2", priceUsd: "10", valueUsd: "20", allocationPercent: "100" },
      { symbol: "XAN", amount: "1", priceUsd: null, valueUsd: null, allocationPercent: null },
      { symbol: "USDC", amount: undefined, priceUsd: "1", valueUsd: "1" },
    ];
    expect(() => buildPortfolioAssetView(malformed, "", "balance", true)).not.toThrow();
    expect(buildPortfolioAssetView(malformed, "", "balance", true).map((asset) => asset.symbol))
      .toEqual(["ETH", "XAN", "BAD", "USDC"]);
    expect(buildPortfolioAssetView(malformed, "", "value").map((asset) => asset.symbol))
      .toEqual(["ETH", "BAD", "USDC", "XAN"]);
    expect(getPortfolioStatusCounts(malformed))
      .toEqual({ all: 4, priced: 1, unpriced: 1, invalid: 2 });
    expect(buildPortfolioAssetView(malformed, "", "symbol", false, "invalid").map((asset) => asset.symbol))
      .toEqual(["BAD", "USDC"]);
  });

  test("handles missing assets and unknown sort keys safely", () => {
    expect(buildPortfolioAssetView(null)).toEqual([]);
    expect(buildPortfolioAssetView(assets, "", "unknown").map((asset) => asset.symbol)).toEqual(["BTC", "ETH", "USDC", "XAN"]);
  });

  test("bounds portfolio search queries before normalization", () => {
    const rows = [{ symbol: "ETH", amount: "1", priceUsd: "1", valueUsd: "1" }];
    expect(buildPortfolioAssetView(rows, "x".repeat(1000000))).toEqual([]);
    expect(buildPortfolioAssetView(rows, "ETH")).toHaveLength(1);
  });


  test("ignores inherited portfolio symbols and treats inherited balances as invalid", () => {
    const inheritedSymbol = Object.create({
      symbol: "ETH",
      amount: "1",
      priceUsd: "2000",
      valueUsd: "2000",
      allocationPercent: "100",
    });
    expect(buildPortfolioAssetView([inheritedSymbol])).toEqual([]);
    expect(getPortfolioStatusCounts([inheritedSymbol])).toMatchObject({ all: 1, invalid: 1 });

    const inheritedAmounts = Object.create({ amount: "1", priceUsd: "2000", valueUsd: "2000" });
    inheritedAmounts.symbol = "ETH";
    expect(buildPortfolioAssetView([inheritedAmounts], "", "balance")).toHaveLength(1);
    expect(getPortfolioStatusCounts([inheritedAmounts])).toMatchObject({ all: 1, invalid: 1 });
  });



  test("ignores accessor-backed portfolio view fields without executing getters", () => {
    const asset = { symbol: "ETH", amount: "1", priceUsd: "2", valueUsd: "2" };
    Object.defineProperty(asset, "symbol", {
      enumerable: true,
      get() { throw new Error("symbol getter executed"); },
    });
    expect(() => buildPortfolioAssetView([asset])).not.toThrow();
    expect(buildPortfolioAssetView([asset])).toEqual([]);
    expect(getPortfolioStatusCounts([asset])).toEqual({
      all: 1, priced: 1, unpriced: 0, invalid: 0,
    });
  });

});
