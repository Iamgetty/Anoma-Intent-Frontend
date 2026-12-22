import { ASSET_SYMBOLS, getAsset, getAssetPrice } from "./assets";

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

  test("does not treat missing or malformed prices as zero", () => {
    expect(getAssetPrice({}, "ETH")).toBeNull();
    expect(getAssetPrice({ ethereum: { usd: -1 } }, "ETH")).toBeNull();
    expect(getAssetPrice(null, "ETH")).toBeNull();
  });
});
