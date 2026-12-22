import { estimateUsdValue } from "./usdEstimate";

describe("estimateUsdValue", () => {
  test("calculates exact USD estimates from supplied market quotes", () => {
    expect(estimateUsdValue("2.5", "ETH", { ethereum: { usd: 3000 } })).toBe("7500");
  });

  test("preserves large fractional values without floating-point loss", () => {
    expect(estimateUsdValue(
      "9007199254740993.123456789",
      "ETH",
      { ethereum: { usd: "0.1" } }
    )).toBe("900719925474099.3123456789");
  });

  test("returns zero for a valid zero amount with a known quote", () => {
    expect(estimateUsdValue("0", "ETH", { ethereum: { usd: 3000 } })).toBe("0");
  });

  test("returns null for missing quotes, invalid amounts or negative values", () => {
    expect(estimateUsdValue("1", "XAN", {})).toBeNull();
    expect(estimateUsdValue("invalid", "ETH", { ethereum: { usd: 3000 } })).toBeNull();
    expect(estimateUsdValue("-1", "ETH", { ethereum: { usd: 3000 } })).toBeNull();
    expect(estimateUsdValue("", "ETH", { ethereum: { usd: 3000 } })).toBeNull();
  });
});
