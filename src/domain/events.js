/**
 * Immutable event application for reconciling intent lifecycle updates.
 * This is a local domain helper, not a durable or authoritative event store.
 */
import { INTENT_STATUSES, transitionIntent } from "./lifecycle";

export class IntentEventError extends Error {
  constructor(message, eventId) {
    super(message);
    this.name = "IntentEventError";
    this.eventId = eventId;
  }
}

const MAX_METADATA_DEPTH = 32;
const MAX_METADATA_NODES = 10000;
const MAX_METADATA_STRING_LENGTH = 16384;
const MAX_METADATA_TOTAL_TEXT_LENGTH = 262144;
const MAX_METADATA_KEY_LENGTH = 256;
const MAX_EVENT_ID_LENGTH = 256;
const MAX_EVENT_HISTORY_LENGTH = 10000;

function cloneMetadataValue(value, eventId, state, depth = 0) {
  state.nodes += 1;
  if (state.nodes > MAX_METADATA_NODES || depth > MAX_METADATA_DEPTH) {
    throw new IntentEventError("Event metadata exceeds the supported size or nesting depth.", eventId);
  }
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "string") {
    state.textLength += value.length;
    if (state.textLength > MAX_METADATA_TOTAL_TEXT_LENGTH) {
      throw new IntentEventError("Event metadata text exceeds the supported size.", eventId);
    }
    if (value.length > MAX_METADATA_STRING_LENGTH) {
      throw new IntentEventError("Event metadata string is too long.", eventId);
    }
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new IntentEventError("Event metadata numbers must be finite.", eventId);
    return value;
  }
  if (!value || typeof value !== "object") {
    throw new IntentEventError("Event metadata must contain only JSON-compatible values.", eventId);
  }
  if (state.seen.has(value)) throw new IntentEventError("Event metadata cannot contain circular references.", eventId);
  state.seen.add(value);
  if (Array.isArray(value)) {
    const cloned = value.map((item) => cloneMetadataValue(item, eventId, state, depth + 1));
    state.seen.delete(value);
    return Object.freeze(cloned);
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new IntentEventError("Event metadata objects must be plain objects.", eventId);
  }
  if (Object.getOwnPropertySymbols(value).length > 0) {
    throw new IntentEventError("Event metadata cannot contain symbol keys.", eventId);
  }
  const cloned = {};
  for (const key of Object.keys(value).sort()) {
    state.textLength += key.length;
    if (state.textLength > MAX_METADATA_TOTAL_TEXT_LENGTH) {
      throw new IntentEventError("Event metadata text exceeds the supported size.", eventId);
    }
    if (key.length > MAX_METADATA_KEY_LENGTH) {
      throw new IntentEventError("Event metadata key is too long.", eventId);
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new IntentEventError("Event metadata cannot contain accessor properties.", eventId);
    }
    Object.defineProperty(cloned, key, {
      value: cloneMetadataValue(descriptor.value, eventId, state, depth + 1),
      enumerable: true,
      writable: false,
      configurable: false,
    });
  }
  state.seen.delete(value);
  return Object.freeze(cloned);
}

function normalizeMetadata(value, eventId) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new IntentEventError("Event metadata must be an object.", eventId);
  }
  try {
    return cloneMetadataValue(value, eventId, { nodes: 0, textLength: 0, seen: new WeakSet() });
  } catch (error) {
    if (error instanceof IntentEventError) throw error;
    throw new IntentEventError("Event metadata could not be safely normalized.", eventId);
  }
}

function normalizeEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    throw new IntentEventError("Intent event must be an object.");
  }
  const eventId = typeof event.event_id === "string" && event.event_id.length <= MAX_EVENT_ID_LENGTH
    ? event.event_id.trim()
    : "";
  if (!eventId) {
    throw new IntentEventError("Event identifier is required.");
  }
  if (!INTENT_STATUSES.includes(event.to_status)) {
    throw new IntentEventError("Event target status is unknown.", eventId);
  }
  if (typeof event.occurred_at !== "string" || event.occurred_at.length > 40 ||
      Number.isNaN(Date.parse(event.occurred_at)) ||
      new Date(event.occurred_at).toISOString() !== event.occurred_at) {
    throw new IntentEventError("Event time must be a canonical ISO-8601 UTC timestamp.", eventId);
  }
  const metadata = normalizeMetadata(event.metadata === undefined ? {} : event.metadata, eventId);

  return Object.freeze({
    event_id: eventId,
    to_status: event.to_status,
    occurred_at: event.occurred_at,
    metadata,
  });
}

function sameEvent(left, right) {
  if (left.event_id !== right.event_id || left.to_status !== right.to_status || left.occurred_at !== right.occurred_at) {
    return false;
  }
  try {
    return JSON.stringify(normalizeMetadata(left.metadata, left.event_id)) === JSON.stringify(right.metadata);
  } catch {
    return false;
  }
}

export function applyIntentEvent(intent, inputEvent) {
  if (!intent || typeof intent !== "object" || Array.isArray(intent)) {
    throw new IntentEventError("Intent must be an object.");
  }
  const event = normalizeEvent(inputEvent);
  const rawHistory = Object.prototype.hasOwnProperty.call(intent, "event_history")
    ? intent.event_history
    : undefined;
  if (rawHistory !== undefined && rawHistory !== null && !Array.isArray(rawHistory)) {
    throw new IntentEventError("Intent event history must be an array.", event.event_id);
  }
  const history = rawHistory || [];
  if (history.length > MAX_EVENT_HISTORY_LENGTH) {
    throw new IntentEventError("Intent event history exceeds the supported size.");
  }
  const seenEventIds = new Set();
  let existing = null;
  for (const item of history) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        typeof item.event_id !== "string" || !item.event_id || item.event_id.length > MAX_EVENT_ID_LENGTH ||
        item.event_id !== item.event_id.trim()) {
      throw new IntentEventError("Intent event history contains an invalid event identifier.", event.event_id);
    }
    if (seenEventIds.has(item.event_id)) {
      throw new IntentEventError("Intent event history contains duplicate event identifiers.", item.event_id);
    }
    seenEventIds.add(item.event_id);
    if (item.event_id === event.event_id) existing = item;
  }

  if (existing) {
    if (sameEvent(existing, event)) return intent;
    throw new IntentEventError("Event identifier was reused with different content.", event.event_id);
  }
  if (history.length >= MAX_EVENT_HISTORY_LENGTH) {
    throw new IntentEventError("Intent event history exceeds the supported size.");
  }

  const nextHistory = Object.freeze([...history, event]);
  return transitionIntent(intent, event.to_status, {
    event_history: nextHistory,
    last_event: event,
    last_event_metadata: event.metadata,
    last_event_at: event.occurred_at,
  });
}
