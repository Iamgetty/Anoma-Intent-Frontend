import { getActivityStatus, getActivityTimestamp } from "./activityPresentation";

describe("activity presentation fields", () => {
  test("prefers the first valid timestamp field", () => {
    expect(getActivityTimestamp({
      time: "not-a-date",
      ts: "2026-12-22T12:00:00Z",
      created_at: "2026-12-21T12:00:00Z",
    })).toBe("2026-12-22T12:00:00Z");
  });

  test("falls back to created_at when earlier fields are absent or invalid", () => {
    expect(getActivityTimestamp({ time: "", created_at: "2026-12-20T00:00:00Z" }))
      .toBe("2026-12-20T00:00:00Z");
  });

  test("does not fabricate timestamps for missing or malformed records", () => {
    expect(getActivityTimestamp(null)).toBeNull();
    expect(getActivityTimestamp({ time: "invalid", ts: 123 })).toBeNull();
  });

  test("normalizes backend statuses and rejects empty or non-string values", () => {
    expect(getActivityStatus({ status: " confirmed " })).toBe("confirmed");
    expect(getActivityStatus({ status: "" })).toBeNull();
    expect(getActivityStatus({ status: 2 })).toBeNull();
    expect(getActivityStatus(null)).toBeNull();
  });
});
