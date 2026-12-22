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
});
