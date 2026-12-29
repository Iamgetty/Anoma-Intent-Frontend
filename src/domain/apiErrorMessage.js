function ownDataValue(record, field) {
  if (!record || typeof record !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, field);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

export function formatApiError(error, fallbackMessage) {
  const errorMessage = ownDataValue(error, "message");
  const rawMessage = typeof errorMessage === "string" && errorMessage.trim()
    ? errorMessage.trim()
    : fallbackMessage;
  const message = typeof rawMessage === "string" && rawMessage.length > 2048
    ? `${rawMessage.slice(0, 2047)}…`
    : rawMessage;
  const details = [];
  const retryable = ownDataValue(error, "retryable");
  const retryAfterMs = ownDataValue(error, "retryAfterMs");
  if (retryable && Number.isFinite(retryAfterMs) && retryAfterMs > 0) {
    const seconds = Math.ceil(retryAfterMs / 1000);
    details.push(`Try again in about ${seconds} ${seconds === 1 ? "second" : "seconds"}.`);
  }
  const requestId = ownDataValue(error, "requestId");
  if (typeof requestId === "string" && requestId.trim()) {
    details.push(`Reference: ${requestId.trim().slice(0, 128)}.`);
  }
  return [message, ...details].filter(Boolean).join(" ");
}
