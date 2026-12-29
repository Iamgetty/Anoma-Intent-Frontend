import { IntentValidationError } from "./intent";
import { validateSufficientBalance, validateSwapIntentInput, validateTransferInput } from "./transaction";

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

  test("checks available balance using exact decimal arithmetic", () => {
    const transfer = { token: "ETH", amount: 1.25 };
    expect(validateSufficientBalance(transfer, { balances: { ETH: "1.250000" } })).toBe(true);
    expect(() => validateSufficientBalance(transfer, { balances: { ETH: "1.249999" } }))
      .toThrow("Insufficient ETH balance. Available: 1.249999 ETH.");
  });

  test("treats an omitted asset balance as zero", () => {
    expect(() => validateSufficientBalance({ token: "ETH", amount: 0.01 }, { balances: {} }))
      .toThrow("Insufficient ETH balance. Available: 0 ETH.");
  });

  test("blocks wallet actions when the last balance refresh failed", () => {
    expect(() => validateSufficientBalance(
      { token: "ETH", amount: 1 },
      { balances: { ETH: "5" } },
      "Balance service offline"
    )).toThrow("Current balance cannot be verified. Refresh before sending.");
  });

  test("blocks wallet actions when the current balance has not loaded", () => {
    expect(() => validateSufficientBalance({ token: "ETH", amount: 1 }, null))
      .toThrow("Current balance cannot be verified. Refresh before sending.");
    expect(() => validateSufficientBalance({ token: "ETH", amount: 1 }, undefined))
      .toThrow("Current balance cannot be verified. Refresh before sending.");
  });

  test("rejects malformed current balances instead of guessing", () => {
    expect(() => validateSufficientBalance({ token: "ETH", amount: 1 }, { balances: { ETH: "1e9" } }))
      .toThrow("Current balance cannot be verified. Refresh before sending.");
  });

  test("checks very small numeric amounts after exponent-free normalization", () => {
    expect(validateSufficientBalance(
      { token: "ETH", amount: 0.0000001 },
      { balances: { ETH: "0.0000001" } }
    )).toBe(true);
    expect(() => validateSufficientBalance(
      { token: "ETH", amount: 0.0000003 },
      { balances: { ETH: "0.0000002" } }
    )).toThrow("Insufficient ETH balance. Available: 0.0000002 ETH.");
  });

  test("rejects oversized sender and recipient identifiers", () => {
    expect(() => validateTransferInput({
      from: "a".repeat(1000000),
      to: "bob",
      token: "ETH",
      amount: "1",
    })).toThrow(IntentValidationError);
    expect(() => validateTransferInput({
      from: "alice",
      to: "b".repeat(1000000),
      token: "ETH",
      amount: "1",
    })).toThrow(IntentValidationError);
  });


  test("does not treat inherited balance values as spendable funds", () => {
    const balances = Object.create({ ETH: "100" });
    expect(() => validateSufficientBalance(
      { token: "ETH", amount: "1" },
      { balances }
    )).toThrow(/Insufficient ETH balance/);
  });


  test("requires own transfer and wallet-balance fields during preflight", () => {
    const inheritedWallet = Object.create({ balances: { ETH: "100" } });
    expect(() => validateSufficientBalance(
      { token: "ETH", amount: "1" },
      inheritedWallet
    )).toThrow(/balance cannot be verified/i);

    const inheritedTransfer = Object.create({ token: "ETH", amount: "1" });
    expect(() => validateSufficientBalance(
      inheritedTransfer,
      { balances: { ETH: "100" } }
    )).toThrow(/Transfer is invalid/);
  });


  test("requires own sender, recipient, token and amount fields", () => {
    const inheritedTransfer = Object.create({
      from: "alice",
      to: "bob",
      token: "ETH",
      amount: "1",
    });
    expect(() => validateTransferInput(inheritedTransfer)).toThrow(IntentValidationError);
  });



  test("ignores accessor-backed transfer and balance fields during preflight", () => {
    const transfer = {};
    const balances = {};
    const wallet = {};
    Object.defineProperty(transfer, "token", { get() { throw new Error("token getter executed"); } });
    Object.defineProperty(transfer, "amount", { get() { throw new Error("amount getter executed"); } });
    Object.defineProperty(wallet, "balances", { get() { throw new Error("balances getter executed"); } });
    Object.defineProperty(balances, "ETH", { get() { throw new Error("balance getter executed"); } });
    expect(() => validateTransferInput({
      from: "alice", to: "bob",
      get token() { throw new Error("input token getter executed"); },
      amount: "1",
    })).toThrow(IntentValidationError);
    expect(() => validateSufficientBalance(transfer, { balances: { ETH: "10" } })).toThrow(/Transfer is invalid/);
    expect(() => validateSufficientBalance({ token: "ETH", amount: "1" }, wallet)).toThrow(/balance cannot be verified/i);
    expect(() => validateSufficientBalance({ token: "ETH", amount: "1" }, { balances })).toThrow(/Insufficient ETH balance/);
  });



  test("rejects an explicitly null balance instead of treating it as zero", () => {
    expect(() => validateSufficientBalance(
      { token: "ETH", amount: "1" },
      { balances: { ETH: null } }
    )).toThrow("Current balance cannot be verified. Refresh before sending.");
  });



  test("does not execute accessor-backed fields while projecting swap intent input", () => {
    const input = Object.defineProperties({}, {
      maker: { get() { throw new Error("maker getter executed"); } },
      amount: { value: "1" },
      from_asset: { value: "ETH" },
      to_asset: { value: "XAN" },
    });
    expect(() => validateSwapIntentInput(input)).toThrow(IntentValidationError);
  });



  test("rejects non-positive and malformed amounts during balance preflight", () => {
    const wallet = { balances: { ETH: "100" } };
    expect(() => validateSufficientBalance({ token: "ETH", amount: "0" }, wallet))
      .toThrow("Transfer amount must be greater than zero.");
    expect(() => validateSufficientBalance({ token: "ETH", amount: "-1" }, wallet))
      .toThrow("Transfer amount must be greater than zero.");
    expect(() => validateSufficientBalance({ token: "ETH", amount: "not-a-number" }, wallet))
      .toThrow("Transfer is invalid.");
    expect(() => validateSufficientBalance({ token: 123, amount: "1" }, wallet))
      .toThrow("Transfer is invalid.");
  });

});
