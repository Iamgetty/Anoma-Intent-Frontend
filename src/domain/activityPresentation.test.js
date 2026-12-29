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

  test("rejects ambiguous, date-only and invalid calendar timestamps", () => {
    expect(getActivityTimestamp({ time: "12/22/2026 12:00:00" })).toBeNull();
    expect(getActivityTimestamp({ time: "2026-12-22" })).toBeNull();
    expect(getActivityTimestamp({ time: "2026-12-22T12:00:00" })).toBeNull();
    expect(getActivityTimestamp({ time: "2026-02-30T12:00:00Z" })).toBeNull();
    expect(getActivityTimestamp({ time: "2026-12-22T12:00:00.000Z" }))
      .toBe("2026-12-22T12:00:00.000Z");
    expect(getActivityTimestamp({ time: "2026-12-22T12:00:00+01:00" }))
      .toBe("2026-12-22T12:00:00+01:00");
  });

  test("normalizes backend statuses and rejects empty or non-string values", () => {
    expect(getActivityStatus({ status: " confirmed " })).toBe("confirmed");
    expect(getActivityStatus({ status: "" })).toBeNull();
    expect(getActivityStatus({ status: 2 })).toBeNull();
    expect(getActivityStatus(null)).toBeNull();
  });

  test("rejects oversized timestamp strings before date parsing", () => {
    const oversizedTimestamp = `2026-12-27T12:00:00.${"1".repeat(10000)}Z`;
    expect(getActivityTimestamp({ time: oversizedTimestamp })).toBeNull();
    expect(getActivityTimestamp({ time: oversizedTimestamp, created_at: "2026-12-27T12:00:00Z" }))
      .toBe("2026-12-27T12:00:00Z");
  });


  test("does not invoke inherited timestamp getters", () => {
    const prototype = Object.create(null);
    Object.defineProperty(prototype, "time", {
      get() {
        throw new Error("inherited timestamp getter must not run");
      },
    });
    const record = Object.create(prototype);
    expect(() => getActivityTimestamp(record)).not.toThrow();
    expect(getActivityTimestamp(record)).toBeNull();
  });

  test("omits oversized backend status text", () => {
    expect(getActivityStatus({ status: "pending" })).toBe("pending");
    expect(getActivityStatus({ status: "x".repeat(10000) })).toBeNull();
    expect(getActivityStatus({ status: `${" ".repeat(1000)}pending` })).toBeNull();
  });


  test("ignores inherited status and timestamp fields", () => {
    expect(getActivityStatus(Object.create({ status: "confirmed" }))).toBeNull();
    expect(getActivityTimestamp(Object.create({ time: "2026-12-27T12:00:00Z" }))).toBeNull();
  });



  test("ignores own accessor-backed timestamp and status fields", () => {
    const record = {};
    Object.defineProperty(record, "time", {
      enumerable: true,
      get() { throw new Error("timestamp getter executed"); },
    });
    Object.defineProperty(record, "status", {
      enumerable: true,
      get() { throw new Error("status getter executed"); },
    });
    expect(() => getActivityTimestamp(record)).not.toThrow();
    expect(() => getActivityStatus(record)).not.toThrow();
    expect(getActivityTimestamp(record)).toBeNull();
    expect(getActivityStatus(record)).toBeNull();
  });

});
