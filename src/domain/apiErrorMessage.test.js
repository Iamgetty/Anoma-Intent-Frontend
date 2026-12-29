import { formatApiError } from "./apiErrorMessage";

describe("formatApiError", () => {
  test("preserves ordinary API messages without extra metadata", () => {
    expect(formatApiError(new Error("Invalid amount"), "Fallback")).toBe("Invalid amount");
  });

  test("adds a retry delay and request reference when provided", () => {
    expect(formatApiError({
      message: "Rate limit exceeded.",
      retryable: true,
      retryAfterMs: 2501,
      requestId: "req-429-1",
    }, "Fallback")).toBe("Rate limit exceeded. Try again in about 3 seconds. Reference: req-429-1.");
  });

  test("uses the fallback and omits invalid metadata", () => {
    expect(formatApiError({ retryable: true, retryAfterMs: 0, requestId: " " }, "Request failed."))
      .toBe("Request failed.");
  });

  test("bounds oversized API messages and request references before display", () => {
    const message = formatApiError({
      message: "x".repeat(10000),
      requestId: "r".repeat(1000),
    }, "Fallback");
    expect(message.length).toBe(2048 + " Reference: ".length + 128 + 1);
    expect(message.startsWith("x".repeat(2047) + "…")).toBe(true);
    expect(message.endsWith(`Reference: ${"r".repeat(128)}.`)).toBe(true);
  });



  test("uses the fallback without executing accessor-backed error fields", () => {
    const error = {};
    ["message", "retryable", "retryAfterMs", "requestId"].forEach((field) => {
      Object.defineProperty(error, field, {
        enumerable: true,
        get() { throw new Error(`${field} getter executed`); },
      });
    });
    expect(() => formatApiError(error, "Unable to load data.")).not.toThrow();
    expect(formatApiError(error, "Unable to load data.")).toBe("Unable to load data.");
  });

});
