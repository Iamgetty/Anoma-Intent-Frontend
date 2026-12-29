import {
  ApiError,
  ApiNetworkError,
  ApiTimeoutError,
  buildApiUrl,
  getBalance,
  requestFaucet,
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

  test("rejects non-HTTP protocols, relative URLs and malformed base URLs", () => {
    expect(() => buildApiUrl("balance", {}, "javascript:alert(1)")).toThrow(/HTTP or HTTPS/);
    expect(() => buildApiUrl("balance", {}, "/api")).toThrow(/absolute HTTP\(S\) URL/);
    expect(() => buildApiUrl("balance", {}, "not a URL")).toThrow(/absolute HTTP\(S\) URL/);
  });

  test("rejects embedded credentials, query strings and fragments", () => {
    expect(() => buildApiUrl("balance", {}, "https://user:pass@api.example/api")).toThrow(/embedded credentials/);
    expect(() => buildApiUrl("balance", {}, "https://api.example/api?token=secret")).toThrow(/query string or fragment/);
    expect(() => buildApiUrl("balance", {}, "https://api.example/api#section")).toThrow(/query string or fragment/);
  });

  test("accepts HTTPS API bases and local HTTP development hosts", () => {
    expect(buildApiUrl("balance", {}, "https://api.example/v1/"))
      .toBe("https://api.example/v1/balance");
    expect(buildApiUrl("balance", {}, "http://localhost:3001/api/"))
      .toBe("http://localhost:3001/api/balance");
    expect(buildApiUrl("balance", {}, "http://127.0.0.1:3001/api"))
      .toBe("http://127.0.0.1:3001/api/balance");
    expect(buildApiUrl("balance", {}, "http://wallet.localhost:3001/api"))
      .toBe("http://wallet.localhost:3001/api/balance");
  });

  test("rejects insecure HTTP API origins outside local development", () => {
    expect(() => buildApiUrl("balance", {}, "http://api.example/api"))
      .toThrow("API base URL must use HTTPS except for local development.");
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

  test("rejects balance responses belonging to a different account", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ user: "bob", balances: { ETH: "99" } }),
    });
    await expect(getBalance("alice", { baseUrl: "https://api.example/api" }))
      .rejects.toThrow("response account does not match the requested account");
  });

  test("rejects faucet responses belonging to a different account", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ user: "bob", balances: { ETH: "99" } }),
    });
    await expect(requestFaucet("alice", { baseUrl: "https://api.example/api" }))
      .rejects.toThrow("response account does not match the requested account");
  });

  test("serializes POST payloads as JSON", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 201,
      text: async () => JSON.stringify({ senderBalance: { balances: { ETH: 1 } }, tx: { id: "tx-1", from: "alice", to: "bob", token: "ETH", amount: 1 } }),
    });
    const payload = { from: "alice", to: "bob", token: "ETH", amount: 1 };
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

  test("rejects a transfer response that changes the submitted transfer details", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        senderBalance: { balances: { ETH: "1" } },
        tx: { id: "tx-1", from: "mallory", to: "bob", token: "ETH", amount: 1 },
      }),
    });
    await expect(sendTransaction(
      { from: "alice", to: "bob", token: "ETH", amount: 1 },
      { baseUrl: "https://api.example/api" }
    )).rejects.toThrow("returned transaction does not match the submitted transfer");
  });

  test("supports intent submission through the shared request pipeline", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ intent: { id: "intent-1", maker: "alice", action: "swap", amount: 1, from_asset: "ETH", to_asset: "XAN", status: "pending" } }),
    });
    await submitIntent({ maker: "alice", action: "swap", amount: 1, from_asset: "ETH", to_asset: "XAN" }, { baseUrl: "https://api.example/api" });
    expect(global.fetch.mock.calls[0][0]).toBe("https://api.example/api/intent");
  });

  test("rejects an intent response that changes the submitted maker or swap terms", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        intent: { id: "intent-1", maker: "mallory", action: "swap", amount: 1, from_asset: "ETH", to_asset: "XAN", status: "pending" },
      }),
    });
    await expect(submitIntent(
      { maker: "alice", action: "swap", amount: 1, from_asset: "ETH", to_asset: "XAN" },
      { baseUrl: "https://api.example/api" }
    )).rejects.toThrow("returned intent does not match the submitted intent");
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
        retryable: false,
        retryAfterMs: null,
      });
  });

  test("exposes retryability and Retry-After metadata for rate limits", async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 429,
      headers: { get: (name) => name === "Retry-After" ? "3" : name === "X-Request-ID" ? "req-429-1" : null },
      text: async () => JSON.stringify({ error: "Rate limit exceeded" }),
    });
    await expect(requestJson("balance", { baseUrl: "https://api.example/api" }))
      .rejects.toMatchObject({
        name: "ApiError",
        status: 429,
        retryable: true,
        retryAfterMs: 3000,
        requestId: "req-429-1",
      });
  });

  test("ignores Retry-After delta values that overflow milliseconds", async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 503,
      headers: { get: (name) => name === "Retry-After" ? "1e308" : null },
      text: async () => JSON.stringify({ error: "Service unavailable" }),
    });
    await expect(requestJson("balance", { baseUrl: "https://api.example/api" }))
      .rejects.toMatchObject({ retryable: true, retryAfterMs: null });
  });

  test("parses HTTP-date Retry-After values into milliseconds", async () => {
    const now = 1000000;
    const nowSpy = jest.spyOn(Date, "now").mockReturnValue(now);
    global.fetch.mockResolvedValue({
      ok: false,
      status: 503,
      headers: { get: () => new Date(now + 5000).toUTCString() },
      text: async () => JSON.stringify({ error: "Service unavailable" }),
    });
    try {
      await expect(requestJson("balance", { baseUrl: "https://api.example/api" }))
        .rejects.toMatchObject({ retryable: true, retryAfterMs: 5000 });
    } finally {
      nowSpy.mockRestore();
    }
  });

  test("marks server errors retryable without inventing a retry delay", async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 503,
      headers: { get: () => null },
      text: async () => JSON.stringify({ error: "Service unavailable" }),
    });
    await expect(requestJson("balance", { baseUrl: "https://api.example/api" }))
      .rejects.toMatchObject({ status: 503, retryable: true, retryAfterMs: null });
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

  test("normalizes network failures without inventing an HTTP status", async () => {
    global.fetch.mockRejectedValue(new Error("offline"));
    await expect(requestJson("balance", { baseUrl: "https://api.example/api" }))
      .rejects.toMatchObject({ name: "ApiNetworkError", status: null, retryable: true });
  });

  test("does not start a fetch when the caller signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(requestJson("health", {
      baseUrl: "https://api.example/api",
      signal: controller.signal,
    })).rejects.toMatchObject({ name: "AbortError" });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("forwards caller cancellation signals", async () => {
    const controller = new AbortController();
    global.fetch.mockResolvedValue({ ok: true, status: 200, text: async () => JSON.stringify({ ok: true }) });
    await requestJson("health", {
      baseUrl: "https://api.example/api", signal: controller.signal, timeoutMs: 0,
    });
    expect(global.fetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  test("aborts requests that exceed their timeout", async () => {
    jest.useFakeTimers();
    global.fetch.mockImplementation((url, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener("abort", () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      });
    }));
    const request = requestJson("slow", { baseUrl: "https://api.example/api", timeoutMs: 25 });
    jest.advanceTimersByTime(25);
    const error = await request.catch((caught) => caught);
    expect(error).toBeInstanceOf(ApiTimeoutError);
    expect(error.retryable).toBe(true);
    jest.useRealTimers();
  });

  test("preserves caller cancellation instead of labeling it a timeout", async () => {
    const controller = new AbortController();
    global.fetch.mockImplementation((url, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener("abort", () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      });
    }));
    const request = requestJson("slow", {
      baseUrl: "https://api.example/api", signal: controller.signal, timeoutMs: 0,
    });
    controller.abort();
    await expect(request).rejects.toMatchObject({ name: "AbortError" });
  });

  test("normalizes adapter failures after caller cancellation to AbortError", async () => {
    const controller = new AbortController();
    let rejectFetch;
    global.fetch.mockImplementation(() => new Promise((resolve, reject) => {
      rejectFetch = reject;
    }));
    const request = requestJson("slow", {
      baseUrl: "https://api.example/api", signal: controller.signal, timeoutMs: 0,
    });
    controller.abort();
    rejectFetch(new Error("adapter stopped unexpectedly"));
    await expect(request).rejects.toMatchObject({
      name: "AbortError",
      message: "The operation was aborted.",
    });
  });

  test("does not accept a response that arrives after caller cancellation", async () => {
    const controller = new AbortController();
    let resolveFetch;
    global.fetch.mockImplementation(() => new Promise((resolve) => { resolveFetch = resolve; }));
    const request = requestJson("health", {
      baseUrl: "https://api.example/api", signal: controller.signal, timeoutMs: 0,
    });
    controller.abort();
    resolveFetch({ ok: true, status: 200, text: async () => JSON.stringify({ ok: true }) });
    await expect(request).rejects.toMatchObject({ name: "AbortError" });
  });

  test("preserves caller cancellation when response-body parsing fails after abort", async () => {
    const controller = new AbortController();
    let resolveBody;
    global.fetch.mockResolvedValue({
      ok: true,
      status: 200,
      text: () => new Promise((resolve) => { resolveBody = resolve; }),
    });
    const request = requestJson("health", {
      baseUrl: "https://api.example/api",
      signal: controller.signal,
      timeoutMs: 0,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(resolveBody).toBeDefined();
    controller.abort();
    resolveBody("{ invalid json");
    await expect(request).rejects.toMatchObject({
      name: "AbortError",
      message: "The operation was aborted.",
    });
  });

  test("keeps local endpoint configuration errors distinct from network failures", async () => {
    await expect(requestJson("", { baseUrl: "https://api.example/api" })).rejects.toBeInstanceOf(TypeError);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("requires explicit API configuration and never falls back to the legacy demo backend", async () => {
    await expect(requestJson("balance", { baseUrl: "" })).rejects.toThrow(
      "API base URL and endpoint path are required."
    );
    expect(global.fetch).not.toHaveBeenCalled();
  });

});
