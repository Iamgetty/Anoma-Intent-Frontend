import { calculatePortfolio } from "./portfolio";

describe("portfolio valuation", () => {
  test("calculates exact USD values from supplied quotes", () => {
    const result = calculatePortfolio({ ETH: "2", USDT: "10" }, { ethereum: { usd: 3000 }, tether: { usd: 1 } });
    expect(result.pricedValueUsd).toBe("6010");
    expect(result.isComplete).toBe(true);
    expect(result.assets[0].valueUsd).toBe("6000");
  });
  test("keeps unpriced assets visible and marks valuation incomplete", () => {
    const result = calculatePortfolio({ ETH: "1", XAN: "50" }, { ethereum: { usd: 2500 } });
    expect(result.pricedValueUsd).toBe("2500");
    expect(result.isComplete).toBe(false);
    expect(result.unpricedSymbols).toEqual(["XAN"]);
    expect(result.assets[1].valueUsd).toBeNull();
  });
  test("preserves very large fractional values without floating-point loss", () => {
    const result = calculatePortfolio({ ETH: "9007199254740993.123456789" }, { ethereum: { usd: "0.1" } });
    expect(result.pricedValueUsd).toBe("900719925474099.3123456789");
    expect(result.assets[0].amount).toBe("9007199254740993.123456789");
  });
  test("does not invent a zero total for missing or empty portfolio data", () => {
    expect(calculatePortfolio(null, {})).toMatchObject({ assets: [], pricedValueUsd: null, isComplete: false });
    expect(calculatePortfolio({}, {})).toMatchObject({ assets: [], pricedValueUsd: null, isComplete: false });
  });
  test("tracks malformed and negative balances as invalid instead of dropping them", () => {
    const result = calculatePortfolio({ ETH: "NaN", BTC: -1 }, {});
    expect(result.assets).toHaveLength(2);
    expect(result.pricedValueUsd).toBeNull();
    expect(result.invalidSymbols).toEqual(["ETH", "BTC"]);
    expect(result.isComplete).toBe(false);
  });
  test("returns an exact zero value for an actual zero balance with a known quote", () => {
    expect(calculatePortfolio({ ETH: "0" }, { ethereum: { usd: 3000 } })).toMatchObject({ pricedValueUsd: "0", isComplete: true });
  });
});
