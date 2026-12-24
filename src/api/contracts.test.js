import {
  ApiContractError,
  parseBalanceResponse,
  parseAccountBalanceResponse,
  parseCollectionResponse,
  parseIntentSubmissionResponse,
  parsePricesResponse,
  parseTransferResponse,
} from "./contracts";

describe("API response contracts", () => {
  test("accepts the wallet balance shape", () => {
    const payload = { user: "alice", balances: { ETH: "2.5" } };
    expect(parseBalanceResponse(payload)).toBe(payload);
  });

  test("requires balance responses to identify the exact requested account", () => {
    const payload = { user: "alice", balances: { ETH: "2" } };
    expect(parseAccountBalanceResponse("alice", payload)).toBe(payload);
    expect(() => parseAccountBalanceResponse("bob", payload)).toThrow("response account does not match the requested account");
    expect(() => parseAccountBalanceResponse("", payload)).toThrow("response account does not match the requested account");
    expect(() => parseAccountBalanceResponse("alice", { balances: { ETH: "2" } })).toThrow(ApiContractError);
  });

  test("rejects missing or malformed balance data", () => {
    expect(() => parseBalanceResponse(null)).toThrow(ApiContractError);
    expect(() => parseBalanceResponse({ user: "alice" })).toThrow("balance.balances");
    expect(() => parseBalanceResponse({ error: "Account not found" })).toThrow("Account not found");
  });

  test("requires arrays for transaction and intent collections", () => {
    expect(parseCollectionResponse("transactions", [{ id: "tx-1" }])).toEqual([{ id: "tx-1" }]);
    expect(() => parseCollectionResponse("transactions", {})).toThrow("expected an array");
    expect(() => parseCollectionResponse("intents", { error: "Unavailable" })).toThrow("Unavailable");
    expect(() => parseCollectionResponse("transactions", [null])).toThrow("item at index 0 must be an object");
    expect(() => parseCollectionResponse("intents", [{ id: "intent-1" }, []])).toThrow("item at index 1 must be an object");
    expect(() => parseCollectionResponse("transactions", ["unexpected"])).toThrow("item at index 0 must be an object");
  });

  test("accepts object-shaped price maps and rejects malformed values", () => {
    const prices = { ethereum: { usd: 3000 } };
    expect(parsePricesResponse(prices)).toBe(prices);
    expect(() => parsePricesResponse([])).toThrow(ApiContractError);
  });

  test("validates transfer submission response fields", () => {
    const response = { senderBalance: { balances: { ETH: "1" } }, tx: { id: "tx-1" } };
    expect(parseTransferResponse(response)).toBe(response);
    expect(() => parseTransferResponse({ tx: {} })).toThrow("send.senderBalance");
  });

  test("validates intent submission response fields", () => {
    const response = { intent: { id: "intent-1" } };
    expect(parseIntentSubmissionResponse(response)).toBe(response);
    expect(() => parseIntentSubmissionResponse({})).toThrow("intent.intent");
  });
});
