import { calculatePortfolioValuation } from "./portfolio";

describe("portfolio valuation", () => {
  test("calculates exact values and complete totals", () => {
    const result = calculatePortfolioValuation({ ETH: "0.1", BTC: "2" }, (s) => ({ ETH: "3000.25", BTC: "50000.10" })[s]);
    expect(result.assets.map((a) => a.valueUsd)).toEqual(["300.025", "100000.2"]);
    expect(result.totalUsd).toBe("100300.225");
    expect(result.totalFormatted).toBe("100300.23");
    expect(result.complete).toBe(true);
  });
  test("keeps partial subtotal distinct from total", () => {
    const result = calculatePortfolioValuation({ ETH: "1", XAN: "500" }, (s) => s === "ETH" ? 3000 : null);
    expect(result.knownSubtotalUsd).toBe("3000");
    expect(result.totalUsd).toBeNull();
    expect(result.unavailableSymbols).toEqual(["XAN"]);
  });
  test("marks invalid amounts unavailable", () => {
    const result = calculatePortfolioValuation({ ETH: "1.2", BAD: "invalid" }, () => 10);
    expect(result.assets[1].unavailableReason).toBe("Invalid balance amount");
    expect(result.complete).toBe(false);
  });
  test("supports an empty portfolio", () => {
    const result = calculatePortfolioValuation({}, () => null);
    expect(result.totalUsd).toBe("0");
    expect(result.totalFormatted).toBe("0.00");
  });
  test("rejects malformed inputs", () => {
    expect(() => calculatePortfolioValuation([], () => 1)).toThrow(TypeError);
    expect(() => calculatePortfolioValuation({}, null)).toThrow(TypeError);
  });
});
