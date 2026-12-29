import { calculatePortfolio } from "./portfolio";

describe("portfolio valuation", () => {
  test("calculates exact USD values from supplied quotes", () => {
    const result = calculatePortfolio({ ETH: "2", USDT: "10" }, { ethereum: { usd: 3000 }, tether: { usd: 1 } });
    expect(result.pricedValueUsd).toBe("6010");
    expect(result.isComplete).toBe(true);
    expect(result.assets[0].valueUsd).toBe("6000");
  });
  test("preserves high-precision price quotes through portfolio valuation", () => {
    const result = calculatePortfolio(
      { ETH: "2" },
      { ethereum: { usd: "0.123456789012345678" } }
    );
    expect(result.assets[0].priceUsd).toBe("0.123456789012345678");
    expect(result.assets[0].valueUsd).toBe("0.246913578024691356");
    expect(result.pricedValueUsd).toBe("0.246913578024691356");
  });

  test("calculates exact allocation percentages from priced portfolio value", () => {
    const result = calculatePortfolio(
      { ETH: "2", USDT: "10" },
      { ethereum: { usd: 3000 }, tether: { usd: 1 } }
    );
    expect(result.assets[0].allocationPercent).toBe("99.83");
    expect(result.assets[1].allocationPercent).toBe("0.17");
  });

  test("identifies the largest priced holding and its exact allocation", () => {
    const result = calculatePortfolio(
      { ETH: "2", BTC: "1", USDT: "10" },
      { ethereum: { usd: 3000 }, bitcoin: { usd: 100 }, tether: { usd: 1 } }
    );
    expect(result.topHoldingSymbol).toBe("ETH");
    expect(result.topHoldingAllocationPercent).toBe("98.2");
  });

  test("selects the true largest holding when displayed allocations round to the same percentage", () => {
    const result = calculatePortfolio(
      { BTC: "1", ETH: "1.0001" },
      { bitcoin: { usd: 1 }, ethereum: { usd: 1 } }
    );
    expect(result.assets[0].allocationPercent).toBe("50");
    expect(result.assets[1].allocationPercent).toBe("50");
    expect(result.topHoldingSymbol).toBe("ETH");
  });

  test("keeps the first asset when priced values are exactly tied", () => {
    const result = calculatePortfolio(
      { ETH: "1", BTC: "1" },
      { ethereum: { usd: 100 }, bitcoin: { usd: 100 } }
    );
    expect(result.topHoldingSymbol).toBe("ETH");
    expect(result.topHoldingAllocationPercent).toBe("50");
  });

  test("returns no top holding when no priced allocation exists", () => {
    expect(calculatePortfolio({ XAN: "5" }, {}).topHoldingSymbol).toBeNull();
    expect(calculatePortfolio({ ETH: "0" }, { ethereum: { usd: 1 } }).topHoldingSymbol).toBeNull();
  });

  test("keeps unpriced assets visible and marks valuation incomplete", () => {
    const result = calculatePortfolio({ ETH: "1", XAN: "50" }, { ethereum: { usd: 2500 } });
    expect(result.pricedValueUsd).toBe("2500");
    expect(result.isComplete).toBe(false);
    expect(result.unpricedSymbols).toEqual(["XAN"]);
    expect(result.assets[1].valueUsd).toBeNull();
    expect(result.assets[1].allocationPercent).toBeNull();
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
  test("does not invent allocation percentages for a zero-valued portfolio", () => {
    const result = calculatePortfolio({ ETH: "0" }, { ethereum: { usd: 3000 } });
    expect(result).toMatchObject({ pricedValueUsd: "0", isComplete: true });
    expect(result.assets[0].allocationPercent).toBeNull();
  });


  test("does not execute accessor-backed balance fields during portfolio valuation", () => {
    const balances = {};
    Object.defineProperty(balances, "ETH", {
      enumerable: true,
      get() { throw new Error("balance getter executed"); },
    });
    expect(() => calculatePortfolio(balances, { ethereum: { usd: 3000 } })).not.toThrow();
    const result = calculatePortfolio(balances, { ethereum: { usd: 3000 } });
    expect(result.assets).toEqual([
      { symbol: "ETH", amount: null, priceUsd: null, valueUsd: null, allocationPercent: null },
    ]);
    expect(result.invalidSymbols).toEqual(["ETH"]);
  });

});
