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
});
