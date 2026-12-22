import { applyIntentEvent, IntentEventError } from "./events";

const event = (overrides = {}) => ({
  event_id: "evt-1",
  to_status: "validated",
  occurred_at: "2026-12-22T12:00:00.000Z",
  metadata: { source: "api" },
  ...overrides,
});

describe("intent event application", () => {
  test("applies an event and records immutable history", () => {
    const original = { id: "intent-1" };
    const next = applyIntentEvent(original, event());
    expect(next).toMatchObject({
      id: "intent-1",
      status: "validated",
      previous_status: "draft",
      last_event_at: "2026-12-22T12:00:00.000Z",
    });
    expect(next.event_history).toHaveLength(1);
    expect(Object.isFrozen(next.event_history)).toBe(true);
    expect(original.status).toBeUndefined();
  });

  test("replaying an identical event is idempotent", () => {
    const first = applyIntentEvent({ id: "intent-2" }, event());
    expect(applyIntentEvent(first, event())).toBe(first);
  });

  test("rejects reuse of an event id with different content", () => {
    const first = applyIntentEvent({ id: "intent-3" }, event());
    expect(() => applyIntentEvent(first, event({ to_status: "cancelled" })))
      .toThrow(IntentEventError);
  });

  test("rejects malformed event identifiers and timestamps", () => {
    expect(() => applyIntentEvent({}, event({ event_id: " " }))).toThrow(IntentEventError);
    expect(() => applyIntentEvent({}, event({ occurred_at: "yesterday" }))).toThrow(IntentEventError);
  });

  test("rejects unknown statuses and invalid metadata", () => {
    expect(() => applyIntentEvent({}, event({ to_status: "unknown" }))).toThrow(IntentEventError);
    expect(() => applyIntentEvent({}, event({ metadata: [] }))).toThrow(IntentEventError);
  });

  test("uses lifecycle rules and rejects an invalid state jump", () => {
    expect(() => applyIntentEvent({ status: "draft" }, event({ to_status: "settled" })))
      .toThrow();
  });

  test("keeps previous event history when appending", () => {
    const first = applyIntentEvent({ id: "intent-4" }, event());
    const second = applyIntentEvent(first, event({
      event_id: "evt-2",
      to_status: "submitted",
      occurred_at: "2026-12-22T12:01:00.000Z",
    }));
    expect(second.event_history.map((item) => item.event_id)).toEqual(["evt-1", "evt-2"]);
    expect(first.event_history).toHaveLength(1);
  });
});
