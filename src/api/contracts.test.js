import {
  ApiContractError,
  parseBalanceResponse,
  parseAccountBalanceResponse,
  parseCollectionResponse,
  parseIntentSubmissionResponse,
  parsePricesResponse,
  parseTransferResponse,
  parseTransferSubmissionResponse,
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

  test("accepts partial supported price maps when at least one valid USD quote is present", () => {
    const prices = { ethereum: { usd: 3000 }, tether: { usd: "1" } };
    expect(parsePricesResponse(prices)).toBe(prices);
  });

  test("rejects empty and unusable price maps instead of treating them as a successful refresh", () => {
    expect(() => parsePricesResponse({})).toThrow("at least one valid USD quote");
    expect(() => parsePricesResponse({ ethereum: { usd: "invalid" } })).toThrow(ApiContractError);
    expect(() => parsePricesResponse({ bitcoin: { usd: -1 } })).toThrow(ApiContractError);
    expect(() => parsePricesResponse([])).toThrow(ApiContractError);
  });

  test("validates transfer submission response fields", () => {
    const response = { senderBalance: { balances: { ETH: "1" } }, tx: { id: "tx-1" } };
    expect(parseTransferResponse(response)).toBe(response);
    expect(() => parseTransferResponse({ tx: {} })).toThrow("send.senderBalance");
  });

  test("validates that the returned transfer matches the submitted sender, recipient, asset and amount", () => {
    const expected = { from: "alice", to: "bob", token: "ETH", amount: "1.25" };
    const response = {
      senderBalance: { balances: { ETH: "3.75" } },
      tx: { id: "tx-1", from: "alice", to: "bob", token: "ETH", amount: 1.25 },
    };
    expect(parseTransferSubmissionResponse(expected, response)).toBe(response);
    expect(() => parseTransferSubmissionResponse(expected, {
      ...response, tx: { ...response.tx, from: "mallory" },
    })).toThrow("returned transaction does not match the submitted transfer");
    expect(() => parseTransferSubmissionResponse(expected, {
      ...response, tx: { ...response.tx, to: "carol" },
    })).toThrow("returned transaction does not match the submitted transfer");
    expect(() => parseTransferSubmissionResponse(expected, {
      ...response, tx: { ...response.tx, token: "BTC" },
    })).toThrow("returned transaction does not match the submitted transfer");
    expect(() => parseTransferSubmissionResponse(expected, {
      ...response, tx: { ...response.tx, amount: "9" },
    })).toThrow("returned transaction does not match the submitted transfer");
  });

  test("validates intent submission response fields", () => {
    const expected = { maker: "alice", action: "swap", amount: "1.25", from_asset: "ETH", to_asset: "XAN" };
    const matchingResponse = {
      intent: { id: "intent-1", maker: "alice", action: "swap", amount: 1.25, from_asset: "ETH", to_asset: "XAN", status: "pending" },
    };
    expect(parseIntentSubmissionResponse(expected, matchingResponse)).toBe(matchingResponse);
    expect(() => parseIntentSubmissionResponse(expected, {})).toThrow("intent.intent");
    expect(() => parseIntentSubmissionResponse(expected, {
      intent: { ...matchingResponse.intent, maker: "mallory" },
    })).toThrow("returned intent does not match the submitted intent");
    expect(() => parseIntentSubmissionResponse(expected, {
      intent: { ...matchingResponse.intent, from_asset: "BTC" },
    })).toThrow("returned intent does not match the submitted intent");
    expect(() => parseIntentSubmissionResponse(expected, {
      intent: { ...matchingResponse.intent, to_asset: "USDC" },
    })).toThrow("returned intent does not match the submitted intent");
    expect(() => parseIntentSubmissionResponse(expected, {
      intent: { ...matchingResponse.intent, amount: "10" },
    })).toThrow("returned intent does not match the submitted intent");
  });

  test("requires a stable own intent identifier in successful intent submissions", () => {
    const expected = { maker: "alice", action: "swap", amount: "1", from_asset: "ETH", to_asset: "XAN" };
    const validIntent = { maker: "alice", action: "swap", amount: "1", from_asset: "ETH", to_asset: "XAN" };
    expect(parseIntentSubmissionResponse(expected, {
      intent: { ...validIntent, id: "intent-1" },
    })).toBeTruthy();
    expect(parseIntentSubmissionResponse(expected, {
      intent: { ...validIntent, intent_id: "intent-2" },
    })).toBeTruthy();
    expect(() => parseIntentSubmissionResponse(expected, { intent: validIntent }))
      .toThrow("returned intent does not match the submitted intent");
    expect(() => parseIntentSubmissionResponse(expected, {
      intent: { ...validIntent, id: " " },
    })).toThrow(ApiContractError);
    const inheritedId = Object.assign(
      Object.create({ id: "inherited-intent-id" }),
      validIntent
    );
    expect(() => parseIntentSubmissionResponse(expected, { intent: inheritedId }))
      .toThrow(ApiContractError);
  });

  test("does not accept inherited fields as valid API contract data", () => {
    expect(() => parseBalanceResponse(Object.create({ balances: { ETH: "1" } }))).toThrow(ApiContractError);
    expect(() => parseAccountBalanceResponse("alice", Object.assign(
      Object.create({ user: "alice" }),
      { balances: { ETH: "1" } }
    ))).toThrow(ApiContractError);

    const inheritedTransfer = {
      senderBalance: { balances: {} },
      tx: Object.create({ from: "alice", to: "bob", token: "ETH", amount: "1" }),
    };
    expect(() => parseTransferSubmissionResponse(
      { from: "alice", to: "bob", token: "ETH", amount: "1" },
      inheritedTransfer
    )).toThrow(ApiContractError);

    const inheritedIntent = {
      intent: Object.create({ maker: "alice", action: "swap", from_asset: "ETH", to_asset: "USDC", amount: "1" }),
    };
    expect(() => parseIntentSubmissionResponse(
      { maker: "alice", action: "swap", from_asset: "ETH", to_asset: "USDC", amount: "1" },
      inheritedIntent
    )).toThrow(ApiContractError);
  });


  test("does not accept inherited collection or price envelope fields", () => {
    expect(() => parseCollectionResponse("transactions", Object.create({
      items: [{ id: "inherited" }],
    }))).toThrow(ApiContractError);
    expect(() => parsePricesResponse(Object.create({
      prices: { bitcoin: { usd: "60000" } },
    }))).toThrow(ApiContractError);
  });


  test("requires own expected transfer and intent fields during response validation", () => {
    const inheritedTransfer = Object.create({ from: "alice", to: "bob", token: "ETH", amount: "1" });
    expect(() => parseTransferSubmissionResponse(inheritedTransfer, {
      senderBalance: { balances: {} },
      tx: { from: "alice", to: "bob", token: "ETH", amount: "1" },
    })).toThrow(ApiContractError);

    const inheritedIntent = Object.create({
      maker: "alice", action: "swap", from_asset: "ETH", to_asset: "USDC", amount: "1",
    });
    expect(() => parseIntentSubmissionResponse(inheritedIntent, {
      intent: { maker: "alice", action: "swap", from_asset: "ETH", to_asset: "USDC", amount: "1" },
    })).toThrow(ApiContractError);
  });


  test("requires a stable transaction ID in successful transfer submissions", () => {
    const expected = { from: "alice", to: "bob", token: "ETH", amount: "1" };
    const response = {
      senderBalance: { balances: { ETH: "1" } },
      tx: { from: "alice", to: "bob", token: "ETH", amount: "1" },
    };
    expect(() => parseTransferSubmissionResponse(expected, response)).toThrow(ApiContractError);
    expect(() => parseTransferSubmissionResponse(expected, {
      ...response,
      tx: { ...response.tx, id: " " },
    })).toThrow(ApiContractError);

    const inheritedId = Object.assign(
      Object.create({ id: "tx-inherited" }),
      { from: "alice", to: "bob", token: "ETH", amount: "1" }
    );
    expect(() => parseTransferSubmissionResponse(expected, {
      ...response,
      tx: inheritedId,
    })).toThrow(ApiContractError);
  });



  test("does not execute accessor-backed API response fields during contract parsing", () => {
    const balance = { balances: {} };
    Object.defineProperty(balance, "error", {
      enumerable: true,
      get() { throw new Error("error getter executed"); },
    });
    expect(() => parseBalanceResponse(balance)).not.toThrow();
    expect(parseBalanceResponse(balance)).toBe(balance);

    const invalidBalance = {};
    Object.defineProperty(invalidBalance, "balances", {
      enumerable: true,
      get() { throw new Error("balances getter executed"); },
    });
    expect(() => parseBalanceResponse(invalidBalance)).toThrow(ApiContractError);
  });


  test("rejects sender balance snapshots attributed to a different account", () => {
    const expected = { from: "alice", to: "bob", token: "ETH", amount: "1" };
    const response = {
      senderBalance: { user: "mallory", balances: { ETH: "999" } },
      tx: { id: "tx-1", from: "alice", to: "bob", token: "ETH", amount: "1" },
    };
    expect(() => parseTransferSubmissionResponse(expected, response))
      .toThrow("sender balance does not match the submitted sender");
  });
});
