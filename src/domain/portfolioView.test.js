import { buildPortfolioAssetView } from "./portfolioView";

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

  test("handles missing assets and unknown sort keys safely", () => {
    expect(buildPortfolioAssetView(null)).toEqual([]);
    expect(buildPortfolioAssetView(assets, "", "unknown").map((asset) => asset.symbol)).toEqual(["BTC", "ETH", "USDC", "XAN"]);
  });
});
