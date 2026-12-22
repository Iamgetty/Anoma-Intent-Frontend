export function formatApiError(error, fallbackMessage) {
  const message = error && typeof error.message === "string" && error.message.trim()
    ? error.message.trim()
    : fallbackMessage;
  const details = [];
  if (error && error.retryable && Number.isFinite(error.retryAfterMs) && error.retryAfterMs > 0) {
    const seconds = Math.ceil(error.retryAfterMs / 1000);
    details.push(`Try again in about ${seconds} ${seconds === 1 ? "second" : "seconds"}.`);
  }
  if (error && typeof error.requestId === "string" && error.requestId.trim()) {
    details.push(`Reference: ${error.requestId.trim()}.`);
  }
  return [message, ...details].filter(Boolean).join(" ");
}
