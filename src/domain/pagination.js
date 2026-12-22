/**
 * Slice a collection into a stable page while keeping page metadata consistent
 * when filtering reduces the number of available records.
 */
export function paginateRecords(records, requestedPage = 1, requestedPageSize = 10) {
  const safeRecords = Array.isArray(records) ? records : [];
  const pageSize = Number.isInteger(requestedPageSize) && requestedPageSize > 0
    ? requestedPageSize
    : 10;
  const total = safeRecords.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Number.isInteger(requestedPage)
    ? Math.min(Math.max(requestedPage, 1), pageCount)
    : 1;
  const startIndex = (page - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, total);
  return {
    items: safeRecords.slice(startIndex, endIndex),
    page,
    pageSize,
    pageCount,
    total,
    start: total === 0 ? 0 : startIndex + 1,
    end: endIndex,
    hasPrevious: page > 1,
    hasNext: page < pageCount,
  };
}
