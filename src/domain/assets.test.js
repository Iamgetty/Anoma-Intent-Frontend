import { ASSET_SYMBOLS, getAsset, getAssetPrice, getAssetPriceDecimal } from "./assets";

describe("asset catalog", () => {
  test("exposes the wallet's current asset symbols", () => {
    expect(ASSET_SYMBOLS).toEqual(["BTC", "ETH", "BNB", "SOL", "TRX", "USDT", "USDC", "XAN"]);
  });
  test("normalizes asset lookup case and whitespace", () => {
    expect(getAsset(" eth ")).toMatchObject({ symbol: "ETH", name: "Ethereum", priceId: "ethereum" });
  });
  test("returns null for unknown assets", () => {
    expect(getAsset("UNKNOWN")).toBeNull();
    expect(getAsset(null)).toBeNull();
  });
  test("resolves only available finite non-negative USD quotes", () => {
    const prices = { ethereum: { usd: 3000 }, tether: { usd: "1" }, bitcoin: { usd: "bad" } };
    expect(getAssetPrice(prices, "ETH")).toBe(3000);
    expect(getAssetPrice(prices, "USDT")).toBe(1);
    expect(getAssetPrice(prices, "BTC")).toBeNull();
    expect(getAssetPrice(prices, "XAN")).toBeNull();
    expect(getAssetPrice(prices, "UNKNOWN")).toBeNull();
  });
  test("preserves high-precision market quotes as decimal strings", () => {
    expect(getAssetPriceDecimal(
      { ethereum: { usd: "3000.123456789012345678" } },
      "ETH"
    )).toBe("3000.123456789012345678");
    expect(getAssetPriceDecimal({ ethereum: { usd: "-1" } }, "ETH")).toBeNull();
  });

  test("does not treat missing or malformed prices as zero", () => {
    expect(getAssetPrice({}, "ETH")).toBeNull();
    expect(getAssetPrice({ ethereum: { usd: -1 } }, "ETH")).toBeNull();
    expect(getAssetPrice(null, "ETH")).toBeNull();
  });

  test("rejects empty, null, boolean, array and non-finite quote values", () => {
    expect(getAssetPrice({ ethereum: { usd: "" } }, "ETH")).toBeNull();
    expect(getAssetPrice({ ethereum: { usd: "   " } }, "ETH")).toBeNull();
    expect(getAssetPrice({ ethereum: { usd: null } }, "ETH")).toBeNull();
    expect(getAssetPrice({ ethereum: { usd: true } }, "ETH")).toBeNull();
    expect(getAssetPrice({ ethereum: { usd: Infinity } }, "ETH")).toBeNull();
    expect(getAssetPrice({ ethereum: [] }, "ETH")).toBeNull();
    expect(getAssetPrice([], "ETH")).toBeNull();
  });

  test("accepts numeric zero as a valid explicit quote", () => {
    expect(getAssetPrice({ ethereum: { usd: 0 } }, "ETH")).toBe(0);
    expect(getAssetPrice({ ethereum: { usd: "0" } }, "ETH")).toBe(0);
  });

  test("does not resolve inherited object prototype names as assets", () => {
    ["__proto__", "constructor", "toString", "hasOwnProperty", "valueOf"].forEach((symbol) => {
      expect(getAsset(symbol)).toBeNull();
      expect(getAssetPriceDecimal({ bitcoin: { usd: "60000" } }, symbol)).toBeNull();
    });
  });


  test("does not read inherited price maps or inherited USD quote fields", () => {
    const inheritedPrices = Object.create({ bitcoin: { usd: "60000" } });
    expect(getAssetPriceDecimal(inheritedPrices, "BTC")).toBeNull();

    const inheritedQuote = Object.create({ usd: "60000" });
    expect(getAssetPriceDecimal({ bitcoin: inheritedQuote }, "BTC")).toBeNull();
  });


  test("rejects oversized asset symbols before normalization", () => {
    expect(getAsset("A".repeat(1000000))).toBeNull();
    expect(getAsset("ETH")).toMatchObject({ symbol: "ETH" });
  });



  test("ignores accessor-backed market quote values without executing getters", () => {
    const prices = {};
    Object.defineProperty(prices, "ethereum", {
      enumerable: true,
      get() { throw new Error("quote getter executed"); },
    });
    const quote = {};
    Object.defineProperty(quote, "usd", {
      enumerable: true,
      get() { throw new Error("usd getter executed"); },
    });
    expect(() => getAssetPriceDecimal(prices, "ETH")).not.toThrow();
    expect(getAssetPriceDecimal(prices, "ETH")).toBeNull();
    expect(getAssetPriceDecimal({ ethereum: quote }, "ETH")).toBeNull();
  });

});
