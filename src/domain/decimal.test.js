import {
  addDecimals,
  compareDecimals,
  DecimalValidationError,
  divideDecimals,
  formatDecimal,
  formatDecimalFixed,
  multiplyDecimals,
  MAX_DECIMAL_LENGTH,
  parseDecimal,
  subtractDecimals,
} from "./decimal";

describe("exact decimal arithmetic", () => {
  test("parses and normalizes base-10 values", () => {
    expect(parseDecimal("00012.3400")).toEqual({ coefficient: "1234", scale: 2 });
    expect(formatDecimal("-0.00400")).toBe("-0.004");
    expect(formatDecimal("100.000")).toBe("100");
  });

  test("rejects ambiguous and non-finite representations", () => {
    ["", "1,000", "1e-8", ".", "1.", "--1", "NaN", "Infinity"].forEach((value) => {
      expect(() => parseDecimal(value)).toThrow(DecimalValidationError);
    });
  });

  test("adds and subtracts without floating point drift", () => {
    expect(addDecimals("0.1", "0.2")).toBe("0.3");
    expect(subtractDecimals("1.00", "0.9")).toBe("0.1");
    expect(subtractDecimals("0.1", "0.3")).toBe("-0.2");
  });

  test("compares values with different scales", () => {
    expect(compareDecimals("1.010", "1.01")).toBe(0);
    expect(compareDecimals("1.009", "1.01")).toBe(-1);
    expect(compareDecimals("-2", "-1.99")).toBe(-1);
  });

  test("multiplies large decimal amounts exactly", () => {
    expect(multiplyDecimals("12345678901234567890.12", "2.5"))
      .toBe("30864197253086419725.3");
  });

  test("handles zero and sign normalization", () => {
    expect(formatDecimal("-0.000")).toBe("0");
    expect(addDecimals("-0.2", "0.2")).toBe("0");
  });

  test("formats fixed decimal places with deterministic half-up rounding", () => {
    expect(formatDecimalFixed("1.005", 2)).toBe("1.01");
    expect(formatDecimalFixed("-1.005", 2)).toBe("-1.01");
    expect(formatDecimalFixed("1.004", 2)).toBe("1.00");
    expect(formatDecimalFixed("12", 2)).toBe("12.00");
    expect(formatDecimalFixed("12.5", 0)).toBe("13");
  });

  test("divides with exact base-10 precision and deterministic rounding", () => {
    expect(divideDecimals("1", "3", 4)).toBe("0.3333");
    expect(divideDecimals("2", "3", 2)).toBe("0.67");
    expect(divideDecimals("10.5", "0.25", 4)).toBe("42");
    expect(divideDecimals("-1", "8", 2)).toBe("-0.13");
    expect(divideDecimals("9007199254740993", "3", 6)).toBe("3002399751580331");
  });

  test("rejects zero divisors and invalid division precision", () => {
    expect(() => divideDecimals("1", "0")).toThrow(DecimalValidationError);
    expect(() => divideDecimals("1", "2", -1)).toThrow(DecimalValidationError);
    expect(() => divideDecimals("1", "2", 1.5)).toThrow(DecimalValidationError);
  });

  test("rejects invalid fixed precision", () => {
    expect(() => formatDecimalFixed("1", -1)).toThrow(DecimalValidationError);
    expect(() => formatDecimalFixed("1", 1.5)).toThrow(DecimalValidationError);
  });

  test("normalizes finite numeric values that stringify with an exponent", () => {
    expect(parseDecimal(1e-7)).toEqual({ coefficient: "1", scale: 7 });
    expect(parseDecimal(1.23e-7)).toEqual({ coefficient: "123", scale: 9 });
    expect(compareDecimals(1e-7, "0.0000001")).toBe(0);
    expect(multiplyDecimals(1e-7, "10")).toBe("0.000001");
  });

  test("bounds decimal input length before constructing large integers", () => {
    expect(parseDecimal("9".repeat(MAX_DECIMAL_LENGTH)).coefficient).toHaveLength(MAX_DECIMAL_LENGTH);
    expect(() => parseDecimal("9".repeat(MAX_DECIMAL_LENGTH + 1))).toThrow(DecimalValidationError);
    expect(() => parseDecimal(" ".repeat(MAX_DECIMAL_LENGTH + 1) + "1")).toThrow(DecimalValidationError);
  });


  test("rejects oversized pre-parsed decimal objects before BigInt or padding", () => {
    expect(() => formatDecimal({ coefficient: "1", scale: 1000000 })).toThrow(DecimalValidationError);
    expect(() => formatDecimal({ coefficient: "9".repeat(2049), scale: 0 })).toThrow(DecimalValidationError);
    expect(formatDecimal({ coefficient: "123", scale: 2 })).toBe("1.23");
  });


  test("rejects non-decimal coefficient strings in parsed decimal objects", () => {
    ["", "1.2", "0x10", "1e3", "+1", "NaN"].forEach((coefficient) => {
      expect(() => formatDecimal({ coefficient, scale: 0 })).toThrow(DecimalValidationError);
    });
  });

});
