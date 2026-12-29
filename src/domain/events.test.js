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

  test("deeply clones and freezes nested metadata without retaining caller references", () => {
    const metadata = { source: "api", nested: { items: [{ value: 1 }] } };
    const next = applyIntentEvent({ id: "intent-nested" }, event({ metadata }));
    metadata.nested.items[0].value = 2;
    expect(next.event_history[0].metadata.nested.items[0].value).toBe(1);
    expect(Object.isFrozen(next.event_history[0].metadata.nested)).toBe(true);
    expect(Object.isFrozen(next.event_history[0].metadata.nested.items)).toBe(true);
    expect(Object.isFrozen(next.event_history[0].metadata.nested.items[0])).toBe(true);
  });

  test("rejects circular, accessor, non-JSON and excessively nested metadata safely", () => {
    const circular = {};
    circular.self = circular;
    expect(() => applyIntentEvent({}, event({ metadata: circular }))).toThrow(IntentEventError);

    const accessor = {};
    Object.defineProperty(accessor, "value", { enumerable: true, get: () => "unsafe" });
    expect(() => applyIntentEvent({}, event({ metadata: accessor }))).toThrow(IntentEventError);

    expect(() => applyIntentEvent({}, event({ metadata: { value: 1n } }))).toThrow(IntentEventError);

    let deeplyNested = "value";
    for (let index = 0; index < 40; index += 1) deeplyNested = { child: deeplyNested };
    expect(() => applyIntentEvent({}, event({ metadata: { deeplyNested } }))).toThrow(IntentEventError);
  });

  test("treats metadata with different key insertion order as the same event", () => {
    const first = applyIntentEvent({ id: "intent-key-order" }, event({ metadata: { a: 1, b: 2 } }));
    expect(applyIntentEvent(first, event({ metadata: { b: 2, a: 1 } }))).toBe(first);
  });

  test("rejects malformed existing event history without leaking serialization errors", () => {
    const circular = {};
    circular.self = circular;
    const intent = {
      status: "validated",
      event_history: [{
        event_id: "evt-1",
        to_status: "validated",
        occurred_at: "2026-12-22T12:00:00.000Z",
        metadata: circular,
      }],
    };
    expect(() => applyIntentEvent(intent, event())).toThrow(IntentEventError);
  });


  test("bounds event identifiers and timestamps before trimming or parsing", () => {
    expect(() => applyIntentEvent({}, event({ event_id: "e".repeat(1000) }))).toThrow(IntentEventError);
    expect(() => applyIntentEvent({}, event({ occurred_at: `2026-12-22T12:00:00Z${" ".repeat(1000)}` })))
      .toThrow(IntentEventError);
  });

  test("rejects oversized event histories before replay lookup", () => {
    const history = Array.from({ length: 10001 }, (_, index) => ({ event_id: `evt-${index}` }));
    expect(() => applyIntentEvent({ event_history: history }, event())).toThrow(IntentEventError);
  });


  test("rejects malformed and duplicate existing event history entries", () => {
    expect(() => applyIntentEvent({ event_history: {} }, event())).toThrow(IntentEventError);
    expect(() => applyIntentEvent({ event_history: [null] }, event())).toThrow(IntentEventError);
    expect(() => applyIntentEvent({ event_history: [{ event_id: " " }] }, event())).toThrow(IntentEventError);
    expect(() => applyIntentEvent({
      event_history: [{ event_id: "evt-1" }, { event_id: "evt-1" }],
    }, event())).toThrow(IntentEventError);
  });

  test("accepts absent or null event history as an empty history", () => {
    expect(applyIntentEvent({ id: "intent-no-history", event_history: null }, event()).event_history)
      .toHaveLength(1);
  });


  test("caps aggregate metadata text across individually valid strings", () => {
    const withinLimit = { values: Array.from({ length: 15 }, () => "x".repeat(16384)) };
    expect(() => applyIntentEvent({}, event({ metadata: withinLimit }))).not.toThrow();

    const overLimit = { values: Array.from({ length: 16 }, () => "x".repeat(16384)) };
    expect(() => applyIntentEvent({}, event({ metadata: overLimit }))).toThrow(IntentEventError);
  });


  test("ignores inherited event history when applying a new event", () => {
    const intent = Object.create({ event_history: [{ event_id: "inherited-event" }] });
    intent.id = "intent-inherited-history";
    const next = applyIntentEvent(intent, event());
    expect(next.event_history.map((item) => item.event_id)).toEqual(["evt-1"]);
  });


  test("rejects inherited and accessor-backed event identity fields", () => {
    const inheritedEvent = Object.create({
      event_id: "evt-inherited",
      to_status: "validated",
      occurred_at: "2026-12-22T12:00:00.000Z",
    });
    expect(() => applyIntentEvent({}, inheritedEvent)).toThrow(IntentEventError);

    const accessorEvent = Object.defineProperties({}, {
      event_id: { get() { throw new Error("event id getter executed"); } },
      to_status: { value: "validated" },
      occurred_at: { value: "2026-12-22T12:00:00.000Z" },
    });
    expect(() => applyIntentEvent({}, accessorEvent)).toThrow(IntentEventError);
  });


  test("rejects accessor-backed and sparse metadata arrays without reading values", () => {
    const accessorArray = [];
    Object.defineProperty(accessorArray, "0", {
      enumerable: true,
      get() { throw new Error("array item getter executed"); },
    });
    accessorArray.length = 1;
    expect(() => applyIntentEvent({}, event({ metadata: { items: accessorArray } })))
      .toThrow(IntentEventError);
    expect(() => applyIntentEvent({}, event({ metadata: { items: new Array(1) } })))
      .toThrow(IntentEventError);
  });

});
