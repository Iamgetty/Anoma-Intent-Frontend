import { paginateRecords } from "./pagination";

describe("paginateRecords", () => {
  const records = Array.from({ length: 23 }, (_, index) => ({ id: index + 1 }));

  test("returns the requested page and accurate range metadata", () => {
    expect(paginateRecords(records, 2, 10)).toEqual({
      items: records.slice(10, 20),
      page: 2,
      pageSize: 10,
      pageCount: 3,
      total: 23,
      start: 11,
      end: 20,
      hasPrevious: true,
      hasNext: true,
    });
  });

  test("clamps page requests when filtering reduces the result set", () => {
    const page = paginateRecords(records.slice(0, 4), 9, 3);
    expect(page.page).toBe(2);
    expect(page.items).toEqual([{ id: 4 }]);
    expect(page.hasNext).toBe(false);
  });

  test("returns a stable empty page for missing collections", () => {
    expect(paginateRecords(null)).toEqual({
      items: [],
      page: 1,
      pageSize: 10,
      pageCount: 1,
      total: 0,
      start: 0,
      end: 0,
      hasPrevious: false,
      hasNext: false,
    });
  });

  test("uses safe defaults for invalid page and size values", () => {
    const result = paginateRecords(records, "bad", 0);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(10);
    expect(result.items).toEqual(records.slice(0, 10));
  });
});
