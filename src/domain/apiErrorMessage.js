export function formatApiError(error, fallbackMessage) {
  const rawMessage = error && typeof error.message === "string" && error.message.trim()
    ? error.message.trim()
    : fallbackMessage;
  const message = typeof rawMessage === "string" && rawMessage.length > 2048
    ? `${rawMessage.slice(0, 2047)}…`
    : rawMessage;
  const details = [];
  if (error && error.retryable && Number.isFinite(error.retryAfterMs) && error.retryAfterMs > 0) {
    const seconds = Math.ceil(error.retryAfterMs / 1000);
    details.push(`Try again in about ${seconds} ${seconds === 1 ? "second" : "seconds"}.`);
  }
  if (error && typeof error.requestId === "string" && error.requestId.trim()) {
    details.push(`Reference: ${error.requestId.trim().slice(0, 128)}.`);
  }
  return [message, ...details].filter(Boolean).join(" ");
}
