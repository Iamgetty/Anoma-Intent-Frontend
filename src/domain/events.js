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

function normalizeEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    throw new IntentEventError("Intent event must be an object.");
  }
  const eventId = typeof event.event_id === "string" ? event.event_id.trim() : "";
  if (!eventId) {
    throw new IntentEventError("Event identifier is required.");
  }
  if (!INTENT_STATUSES.includes(event.to_status)) {
    throw new IntentEventError("Event target status is unknown.", eventId);
  }
  if (typeof event.occurred_at !== "string" ||
      Number.isNaN(Date.parse(event.occurred_at)) ||
      new Date(event.occurred_at).toISOString() !== event.occurred_at) {
    throw new IntentEventError("Event time must be a canonical ISO-8601 UTC timestamp.", eventId);
  }
  const metadata = event.metadata === undefined ? {} : event.metadata;
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new IntentEventError("Event metadata must be an object.", eventId);
  }

  return Object.freeze({
    event_id: eventId,
    to_status: event.to_status,
    occurred_at: event.occurred_at,
    metadata: Object.freeze({ ...metadata }),
  });
}

function sameEvent(left, right) {
  return left.event_id === right.event_id &&
    left.to_status === right.to_status &&
    left.occurred_at === right.occurred_at &&
    JSON.stringify(left.metadata) === JSON.stringify(right.metadata);
}

export function applyIntentEvent(intent, inputEvent) {
  if (!intent || typeof intent !== "object" || Array.isArray(intent)) {
    throw new IntentEventError("Intent must be an object.");
  }
  const event = normalizeEvent(inputEvent);
  const history = Array.isArray(intent.event_history) ? intent.event_history : [];
  const existing = history.find((item) => item && item.event_id === event.event_id);

  if (existing) {
    if (sameEvent(existing, event)) return intent;
    throw new IntentEventError("Event identifier was reused with different content.", event.event_id);
  }

  const nextHistory = Object.freeze([...history, event]);
  return transitionIntent(intent, event.to_status, {
    event_history: nextHistory,
    last_event: event,
    last_event_metadata: event.metadata,
    last_event_at: event.occurred_at,
  });
}
