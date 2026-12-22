import { IntentValidationError } from "./intent";
import { validateSwapIntentInput, validateTransferInput } from "./transaction";

describe("wallet form domain validation", () => {
  test("normalizes a valid transfer payload", () => {
    expect(validateTransferInput({ from: " alice ", to: " bob ", token: "eth", amount: "1.25" }))
      .toEqual({ from: "alice", to: "bob", token: "ETH", amount: 1.25 });
  });

  test("rejects malformed transfer parties and self-transfers", () => {
    expect(() => validateTransferInput({ from: "", to: "bob", token: "ETH", amount: 1 }))
      .toThrow(IntentValidationError);
    expect(() => validateTransferInput({ from: "alice", to: " ", token: "ETH", amount: 1 }))
      .toThrow(IntentValidationError);
    expect(() => validateTransferInput({ from: "alice", to: "alice", token: "ETH", amount: 1 }))
      .toThrow("Sender and recipient must be different.");
  });

  test("rejects invalid transfer amount and asset", () => {
    expect(() => validateTransferInput({ from: "alice", to: "bob", token: "?", amount: 1 }))
      .toThrow(IntentValidationError);
    expect(() => validateTransferInput({ from: "alice", to: "bob", token: "ETH", amount: 0 }))
      .toThrow(IntentValidationError);
  });

  test("normalizes swap input through the shared intent domain", () => {
    expect(validateSwapIntentInput({ maker: " alice ", amount: "2", from_asset: "eth", to_asset: "xan" }))
      .toMatchObject({ maker: "alice", action: "swap", amount: 2, from_asset: "ETH", to_asset: "XAN" });
  });

  test("rejects same-asset swaps", () => {
    expect(() => validateSwapIntentInput({ maker: "alice", amount: 1, from_asset: "ETH", to_asset: "ETH" }))
      .toThrow(IntentValidationError);
  });

  test("rejects transfers that exceed the available asset balance", () => {
    expect(() => validateTransferInput({
      from: "alice", to: "bob", token: "ETH", amount: "1.01",
    }, { ETH: "1.00" })).toThrow("Insufficient available ETH balance.");
  });

  test("accepts a transfer exactly equal to the available balance", () => {
    expect(validateTransferInput({
      from: "alice", to: "bob", token: "ETH", amount: "1.00",
    }, { ETH: "1" }).amount).toBe(1);
  });

  test("rejects swaps that exceed the available input-asset balance", () => {
    expect(() => validateSwapIntentInput({
      maker: "alice", amount: "3", from_asset: "ETH", to_asset: "XAN",
    }, { ETH: "2.5" })).toThrow("Insufficient available ETH balance.");
  });

  test("does not require a local balance snapshot when none is available", () => {
    expect(validateTransferInput({
      from: "alice", to: "bob", token: "ETH", amount: "1",
    })).toMatchObject({ amount: 1 });
  });

  test("rejects malformed balance snapshots instead of treating them as zero", () => {
    expect(() => validateTransferInput({
      from: "alice", to: "bob", token: "ETH", amount: "1",
    }, { ETH: "unknown" })).toThrow("Available balance data is invalid.");
  });

  test("compares small decimal amounts and numeric balance snapshots exactly", () => {
    expect(validateTransferInput({
      from: "alice", to: "bob", token: "ETH", amount: "0.0000001",
    }, { ETH: 0.0000002 }).amount).toBe(0.0000001);
    expect(() => validateTransferInput({
      from: "alice", to: "bob", token: "ETH", amount: "0.0000003",
    }, { ETH: 0.0000002 })).toThrow("Insufficient available ETH balance.");
  });
});
