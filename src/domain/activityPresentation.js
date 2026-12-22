/**
 * Resolve the first valid backend timestamp field without assuming a timezone or
 * manufacturing a timestamp for records that do not carry one.
 */
export function getActivityTimestamp(record) {
  if (!record || typeof record !== "object") return null;
  for (const field of ["time", "ts", "created_at"]) {
    const value = record[field];
    if (typeof value === "string" && value.trim() && Number.isFinite(Date.parse(value))) {
      return value;
    }
  }
  return null;
}

export function getActivityStatus(record) {
  if (!record || typeof record.status !== "string") return null;
  const status = record.status.trim();
  return status || null;
}
