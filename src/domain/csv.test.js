import { downloadCsv, quoteCsvCell, serializeCsvRows } from "./csv";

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

describe("CSV download cleanup", () => {
  const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    if (originalCreateObjectURL) Object.defineProperty(URL, "createObjectURL", originalCreateObjectURL);
    else delete URL.createObjectURL;
    if (originalRevokeObjectURL) Object.defineProperty(URL, "revokeObjectURL", originalRevokeObjectURL);
    else delete URL.revokeObjectURL;
  });

  test("removes the download link and revokes its blob URL when clicking fails", () => {
    jest.useFakeTimers();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: jest.fn(() => "blob:csv-test"),
    });
    const revokeObjectURL = jest.fn();
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL,
    });
    jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
      throw new Error("Download blocked");
    });

    expect(() => downloadCsv('"a"\\r\\n"1"', "test.csv")).toThrow("Download blocked");
    expect(document.querySelector('a[download="test.csv"]')).toBeNull();
    jest.runOnlyPendingTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:csv-test");
  });
});
