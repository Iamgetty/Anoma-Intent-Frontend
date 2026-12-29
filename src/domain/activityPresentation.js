/**
 * Resolve the first valid backend timestamp field without assuming a timezone or
 * manufacturing a timestamp for records that do not carry one.
 */
export function getActivityTimestamp(record) {
  if (!record || typeof record !== "object") return null;
  for (const field of ["time", "ts", "created_at"]) {
    if (!Object.prototype.hasOwnProperty.call(record, field)) continue;
    const value = record[field];
    if ( typeof value !== "string" || value.length > 40 || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) continue;
    const datePart = value.slice(0, 10);
    const dateOnly = new Date(`${datePart}T00:00:00Z`);
    if (
      !Number.isFinite(dateOnly.getTime())
      || dateOnly.toISOString().slice(0, 10) !== datePart
      || !Number.isFinite(Date.parse(value))
    ) continue;
    return value;
  }
  return null;
}

export function getActivityStatus(record) {
  if (!record || typeof record !== "object" || !Object.prototype.hasOwnProperty.call(record, "status") || typeof record.status !== "string" || record.status.length > 128) return null;
  const status = record.status.trim();
  return status || null;
}
