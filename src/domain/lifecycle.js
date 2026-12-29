/**
 * Deterministic intent lifecycle rules.
 * This module models state transitions only; it does not submit or execute transactions.
 */

export const INTENT_STATUSES = Object.freeze([
  "draft",
  "validated",
  "submitted",
  "solving",
  "proposed",
  "accepted",
  "executing",
  "settled",
  "rejected",
  "cancelled",
  "expired",
  "failed",
]);

const TRANSITIONS = Object.freeze({
  draft: ["validated", "cancelled"],
  validated: ["submitted", "cancelled"],
  submitted: ["solving", "rejected", "cancelled", "expired", "failed"],
  solving: ["proposed", "rejected", "cancelled", "expired", "failed"],
  proposed: ["accepted", "rejected", "cancelled", "expired", "failed"],
  accepted: ["executing", "cancelled", "failed"],
  executing: ["settled", "failed"],
  settled: [],
  rejected: [],
  cancelled: [],
  expired: [],
  failed: [],
});

export class IntentTransitionError extends Error {
  constructor(message, from, to) {
    super(message);
    this.name = "IntentTransitionError";
    this.from = from;
    this.to = to;
  }
}

export function canTransitionIntent(from, to) {
  return Object.prototype.hasOwnProperty.call(TRANSITIONS, from) && TRANSITIONS[from].includes(to);
}

export function getAllowedIntentTransitions(status) {
  if (!Object.prototype.hasOwnProperty.call(TRANSITIONS, status)) {
    throw new IntentTransitionError("Unknown intent status.", status, undefined);
  }
  return [...TRANSITIONS[status]];
}

export function transitionIntent(intent, nextStatus, metadata = {}) {
  if (!intent || typeof intent !== "object" || Array.isArray(intent)) {
    throw new IntentTransitionError("Intent must be an object.", undefined, nextStatus);
  }
  const statusDescriptor = Object.getOwnPropertyDescriptor(intent, "status");
  if (statusDescriptor && !Object.prototype.hasOwnProperty.call(statusDescriptor, "value")) {
    throw new IntentTransitionError("Current intent status cannot be an accessor property.", undefined, nextStatus);
  }
  const currentStatus = statusDescriptor ? statusDescriptor.value : "draft";
  if (!Object.prototype.hasOwnProperty.call(TRANSITIONS, currentStatus)) {
    throw new IntentTransitionError("Current intent status is unknown.", currentStatus, nextStatus);
  }
  if (!canTransitionIntent(currentStatus, nextStatus)) {
    throw new IntentTransitionError(
      `Transition from "${currentStatus}" to "${nextStatus}" is not allowed.`,
      currentStatus,
      nextStatus
    );
  }
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new IntentTransitionError("Transition metadata must be an object.", currentStatus, nextStatus);
  }

  const copyDataProperties = (record, label) => {
    const copied = {};
    for (const key of Object.keys(record)) {
      const descriptor = Object.getOwnPropertyDescriptor(record, key);
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new IntentTransitionError(`${label} cannot contain accessor properties.`, currentStatus, nextStatus);
      }
      Object.defineProperty(copied, key, {
        value: descriptor.value,
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return copied;
  };

  return Object.freeze({
    ...copyDataProperties(intent, "Intent"),
    ...copyDataProperties(metadata, "Transition metadata"),
    status: nextStatus,
    previous_status: currentStatus,
  });
}
