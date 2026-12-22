import { calculatePortfolio } from "./portfolio";

describe("portfolio valuation", () => {
  test("calculates available USD values from supplied quotes", () => {
    const result = calculatePortfolio(
      { ETH: "2", USDT: 10 },
      { ethereum: { usd: 3000 }, tether: { usd: 1 } }
    );
    expect(result.pricedValueUsd).toBe(6010);
    expect(result.isComplete).toBe(true);
    expect(result.assets).toEqual([
      { symbol: "ETH", amount: 2, priceUsd: 3000, valueUsd: 6000 },
      { symbol: "USDT", amount: 10, priceUsd: 1, valueUsd: 10 },
    ]);
  });

  test("keeps unpriced assets visible and marks valuation incomplete", () => {
    const result = calculatePortfolio(
      { ETH: 1, XAN: 50 },
      { ethereum: { usd: 2500 } }
    );
    expect(result.pricedValueUsd).toBe(2500);
    expect(result.isComplete).toBe(false);
    expect(result.unpricedSymbols).toEqual(["XAN"]);
    expect(result.assets[1].valueUsd).toBeNull();
  });

  test("does not fabricate values for invalid portfolio inputs", () => {
    expect(calculatePortfolio(null, {})).toMatchObject({
      assets: [],
      pricedValueUsd: null,
      isComplete: false,
    });
    expect(calculatePortfolio({ ETH: "NaN", BTC: -1 }, {})).toMatchObject({
      assets: [],
      pricedValueUsd: 0,
      isComplete: false,
    });
  });

  test("returns zero for an actual zero balance with a known quote", () => {
    expect(calculatePortfolio({ ETH: 0 }, { ethereum: { usd: 3000 } }))
      .toMatchObject({ pricedValueUsd: 0, isComplete: true });
  });
});
