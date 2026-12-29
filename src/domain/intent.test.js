import {
  createIntent,
  IntentValidationError,
  normalizeAmount,
  normalizeAssetId,
} from "./intent";

describe("intent domain", () => {
  test("normalizes asset identifiers", () => {
    expect(normalizeAssetId(" eth ")).toBe("ETH");
  });

  test("rejects malformed asset identifiers", () => {
    expect(() => normalizeAssetId("E")).toThrow(IntentValidationError);
    expect(() => normalizeAssetId("ETH/USDC")).toThrow(IntentValidationError);
  });

  test("accepts only finite positive amounts", () => {
    expect(normalizeAmount("1.25")).toBe(1.25);
    [0, -1, Infinity, NaN, "not-a-number"].forEach((value) => {
      expect(() => normalizeAmount(value)).toThrow(IntentValidationError);
    });
  });

  test("creates a normalized immutable swap intent", () => {
    const intent = createIntent({
      maker: " alice ",
      action: "SWAP",
      amount: "2.5",
      from_asset: "eth",
      to_asset: "usdc",
    });
    expect(intent).toEqual({
      maker: "alice",
      action: "swap",
      amount: 2.5,
      from_asset: "ETH",
      to_asset: "USDC",
    });
    expect(Object.isFrozen(intent)).toBe(true);
  });

  test("rejects same-asset swaps", () => {
    expect(() => createIntent({
      maker: "alice",
      action: "swap",
      amount: 1,
      from_asset: "ETH",
      to_asset: "ETH",
    })).toThrow("two different assets");
  });

  test("rejects unknown actions and missing makers", () => {
    const base = { maker: "alice", amount: 1, from_asset: "ETH", to_asset: "USDC" };
    expect(() => createIntent({ ...base, action: "mint" })).toThrow(IntentValidationError);
    expect(() => createIntent({ ...base, maker: " " , action: "swap" })).toThrow(IntentValidationError);
  });

  test("rejects non-decimal string formats and unsafe numeric precision", () => {
    ["0x10", "1e-8", "1,000", "  ", "Infinity"].forEach((value) => {
      expect(() => normalizeAmount(value)).toThrow(IntentValidationError);
    });
    expect(() => normalizeAmount("0.10000000000000001")).toThrow(IntentValidationError);
  });

  test("accepts normalized decimal strings without changing their value", () => {
    expect(normalizeAmount("0001.2300")).toBe(1.23);
    expect(normalizeAmount("0.0000001")).toBe(0.0000001);
  });

  test("rejects oversized asset identifiers, makers and action names", () => {
    expect(() => normalizeAssetId("A".repeat(1000000))).toThrow(IntentValidationError);
    expect(() => createIntent({
      maker: "m".repeat(1000000),
      action: "swap",
      amount: 1,
      from_asset: "ETH",
      to_asset: "USDC",
    })).toThrow(IntentValidationError);
    expect(() => createIntent({
      maker: "alice",
      action: "swap".repeat(1000),
      amount: 1,
      from_asset: "ETH",
      to_asset: "USDC",
    })).toThrow(IntentValidationError);
  });


  test("requires own action, maker, amount and asset fields", () => {
    const inheritedIntent = Object.create({
      action: "swap",
      maker: "alice",
      amount: "1",
      from_asset: "ETH",
      to_asset: "USDC",
    });
    expect(() => createIntent(inheritedIntent)).toThrow(IntentValidationError);
  });



  test("ignores accessor-backed intent fields without executing getters", () => {
    const input = {};
    Object.defineProperty(input, "maker", {
      enumerable: true,
      get() { throw new Error("maker getter executed"); },
    });
    expect(() => createIntent({
      ...input,
      action: "swap",
      amount: 1,
      from_asset: "ETH",
      to_asset: "XAN",
    })).toThrow(IntentValidationError);
    expect(() => createIntent(Object.defineProperties({}, {
      maker: { get() { throw new Error("maker getter executed"); } },
      action: { value: "swap" },
      amount: { value: 1 },
      from_asset: { value: "ETH" },
      to_asset: { value: "XAN" },
    }))).toThrow(IntentValidationError);
  });

});
