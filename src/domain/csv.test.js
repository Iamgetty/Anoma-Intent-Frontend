import { quoteCsvCell, serializeCsvRows } from "./csv";

describe("CSV serialization helpers", () => {
  test("quotes cells and escapes commas, quotes and line breaks", () => {
    expect(quoteCsvCell('alpha,"beta"')).toBe('"alpha,""beta"""');
    expect(quoteCsvCell("line\nbreak")).toBe('"line\nbreak"');
    expect(serializeCsvRows([["a", "b"], ["1", "2"]])).toBe('"a","b"\r\n"1","2"');
  });

  test("neutralizes spreadsheet formula-like cells", () => {
    expect(quoteCsvCell("=SUM(1,1)")).toBe('"\'=SUM(1,1)"');
    expect(quoteCsvCell("  @cmd")).toBe('"\'  @cmd"');
    expect(quoteCsvCell("-1+2")).toBe('"\'-1+2"');
  });

  test("handles null values and malformed row collections", () => {
    expect(quoteCsvCell(null)).toBe('""');
    expect(serializeCsvRows(null)).toBe("");
    expect(serializeCsvRows([null, ["ok"]])).toBe('\r\n"ok"');
  });
});
