import {
  ApiError,
  buildApiUrl,
  getBalance,
  requestJson,
  sendTransaction,
  submitIntent,
} from "./client";

describe("API client", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  test("builds endpoint URLs and safely encodes query parameters", () => {
    expect(buildApiUrl("/balance", { user: "alice bob", omitted: null }, "https://api.example/v1/"))
      .toBe("https://api.example/v1/balance?user=alice+bob");
  });

  test("rejects missing endpoint configuration", () => {
    expect(() => buildApiUrl("", {}, "https://api.example")).toThrow(TypeError);
  });

  test("sends GET requests and parses JSON responses", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ user: "alice", balances: {} }),
    });
    await expect(getBalance("alice", { baseUrl: "https://api.example/api" }))
      .resolves.toEqual({ user: "alice", balances: {} });
    expect(global.fetch).toHaveBeenCalledWith(
      "https://api.example/api/balance?user=alice",
      expect.objectContaining({ headers: {} })
    );
  });

  test("serializes POST payloads as JSON", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 201,
      text: async () => JSON.stringify({ tx: { id: "tx-1" } }),
    });
    const payload = { from: "alice", to: "bob", amount: 1 };
    await sendTransaction(payload, { baseUrl: "https://api.example/api" });
    expect(global.fetch).toHaveBeenCalledWith(
      "https://api.example/api/send",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    );
  });

  test("supports intent submission through the shared request pipeline", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ intent: { id: "intent-1" } }),
    });
    await submitIntent({ maker: "alice" }, { baseUrl: "https://api.example/api" });
    expect(global.fetch.mock.calls[0][0]).toBe("https://api.example/api/intent");
  });

  test("surfaces structured API errors", async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 422,
      text: async () => JSON.stringify({ error: "Invalid amount" }),
    });
    await expect(requestJson("send", { baseUrl: "https://api.example/api" }))
      .rejects.toMatchObject({
        name: "ApiError",
        status: 422,
        message: "Invalid amount",
      });
  });

  test("rejects malformed JSON responses", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => "not-json",
    });
    await expect(requestJson("prices", { baseUrl: "https://api.example/api" }))
      .rejects.toBeInstanceOf(ApiError);
  });

  test("supports empty successful responses", async () => {
    global.fetch.mockResolvedValue({ ok: true, status: 204, text: async () => "" });
    await expect(requestJson("health", { baseUrl: "https://api.example/api" })).resolves.toBeNull();
  });
});
