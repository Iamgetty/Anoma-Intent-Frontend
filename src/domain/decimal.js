/* global BigInt */
/**
 * Exact base-10 arithmetic for display and validation boundaries.
 * Values are represented as decimal strings; no binary floating-point math is used.
 * This module does not decide token precision or network-specific rounding rules.
 */

export const MAX_DECIMAL_LENGTH = 1024;
const MAX_PARSED_DECIMAL_SIZE = MAX_DECIMAL_LENGTH * 2;

export class DecimalValidationError extends Error {
  constructor(message, value) {
    super(message);
    this.name = "DecimalValidationError";
    this.value = value;
  }
}


function expandNumberExponent(value) {
  const raw = String(value).toLowerCase();
  if (!raw.includes("e")) return raw;
  const [mantissa, exponentText] = raw.split("e");
  const exponent = Number(exponentText);
  const negative = mantissa.startsWith("-");
  const unsigned = negative ? mantissa.slice(1) : mantissa;
  const [integerPart, fractionPart = ""] = unsigned.split(".");
  const digits = integerPart + fractionPart;
  const decimalPosition = integerPart.length + exponent;
  let expanded;
  if (decimalPosition <= 0) {
    expanded = `0.${"0".repeat(-decimalPosition)}${digits}`;
  } else if (decimalPosition >= digits.length) {
    expanded = digits + "0".repeat(decimalPosition - digits.length);
  } else {
    expanded = `${digits.slice(0, decimalPosition)}.${digits.slice(decimalPosition)}`;
  }
  return negative ? `-${expanded}` : expanded;
}

export function parseDecimal(value) {
  if (typeof value !== "string" && typeof value !== "number") {
    throw new DecimalValidationError("Decimal value must be a string or finite number.", value);
  }
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new DecimalValidationError("Decimal value must be finite.", value);
  }
  if (typeof value === "string" && value.length > MAX_DECIMAL_LENGTH) {
    throw new DecimalValidationError(`Decimal value must not exceed ${MAX_DECIMAL_LENGTH} characters.`, value);
  }
  const raw = typeof value === "number" ? expandNumberExponent(value) : value.trim();
  if (raw.length > MAX_DECIMAL_LENGTH) {
    throw new DecimalValidationError(`Decimal value must not exceed ${MAX_DECIMAL_LENGTH} characters.`, value);
  }
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match) {
    throw new DecimalValidationError("Use a plain base-10 decimal without separators or exponent notation.", value);
  }
  const sign = match[1] === "-" ? "-" : "";
  const integerPart = match[2].replace(/^0+(?=\d)/, "");
  const fractionPart = (match[3] || "").replace(/0+$/, "");
  const scale = fractionPart.length;
  const magnitude = (integerPart + fractionPart).replace(/^0+(?=\d)/, "");
  const coefficient = magnitude === "0" ? "0" : `${sign}${magnitude}`;
  return Object.freeze({ coefficient, scale });
}

function align(left, right) {
  const scale = Math.max(left.scale, right.scale);
  const factorLeft = 10n ** BigInt(scale - left.scale);
  const factorRight = 10n ** BigInt(scale - right.scale);
  return {
    left: BigInt(left.coefficient) * factorLeft,
    right: BigInt(right.coefficient) * factorRight,
    scale,
  };
}

export function formatDecimal(value) {
  const parsed = typeof value === "string" || typeof value === "number" ? parseDecimal(value) : value;
  if (!parsed || typeof parsed.coefficient !== "string" || parsed.coefficient.length > MAX_PARSED_DECIMAL_SIZE ||
      !/^-?\\d+$/.test(parsed.coefficient) || !Number.isInteger(parsed.scale) ||
      parsed.scale < 0 || parsed.scale > MAX_PARSED_DECIMAL_SIZE) {
    throw new DecimalValidationError("Invalid parsed decimal value.", value);
  }
  const coefficient = BigInt(parsed.coefficient);
  const negative = coefficient < 0n;
  const digits = (negative ? -coefficient : coefficient).toString().padStart(parsed.scale + 1, "0");
  if (parsed.scale === 0) return `${negative ? "-" : ""}${digits}`;
  const split = digits.length - parsed.scale;
  const integerPart = digits.slice(0, split);
  const fractionPart = digits.slice(split).replace(/0+$/, "");
  return `${negative ? "-" : ""}${integerPart}${fractionPart ? `.${fractionPart}` : ""}`;
}

export function compareDecimals(leftValue, rightValue) {
  const values = align(parseDecimal(leftValue), parseDecimal(rightValue));
  return values.left < values.right ? -1 : values.left > values.right ? 1 : 0;
}

export function addDecimals(leftValue, rightValue) {
  const values = align(parseDecimal(leftValue), parseDecimal(rightValue));
  return formatDecimal({ coefficient: (values.left + values.right).toString(), scale: values.scale });
}

export function subtractDecimals(leftValue, rightValue) {
  const values = align(parseDecimal(leftValue), parseDecimal(rightValue));
  return formatDecimal({ coefficient: (values.left - values.right).toString(), scale: values.scale });
}

export function multiplyDecimals(leftValue, rightValue) {
  const left = parseDecimal(leftValue);
  const right = parseDecimal(rightValue);
  return formatDecimal({
    coefficient: (BigInt(left.coefficient) * BigInt(right.coefficient)).toString(),
    scale: left.scale + right.scale,
  });
}

/**
 * Divide two base-10 values and round to the requested number of fractional
 * places using integer arithmetic (half away from zero).
 */
export function divideDecimals(leftValue, rightValue, decimalPlaces = 18) {
  if (!Number.isInteger(decimalPlaces) || decimalPlaces < 0 || decimalPlaces > 100) {
    throw new DecimalValidationError("Decimal places must be an integer between 0 and 100.", decimalPlaces);
  }
  const left = parseDecimal(leftValue);
  const right = parseDecimal(rightValue);
  let numerator = BigInt(left.coefficient);
  let denominator = BigInt(right.coefficient);
  if (denominator === 0n) {
    throw new DecimalValidationError("Cannot divide by zero.", rightValue);
  }
  const exponent = right.scale + decimalPlaces - left.scale;
  if (exponent >= 0) numerator *= 10n ** BigInt(exponent);
  else denominator *= 10n ** BigInt(-exponent);
  if (denominator < 0n) {
    numerator = -numerator;
    denominator = -denominator;
  }
  let quotient = numerator / denominator;
  const remainder = numerator % denominator;
  if ((remainder < 0n ? -remainder : remainder) * 2n >= denominator) {
    quotient += numerator < 0n ? -1n : 1n;
  }
  return formatDecimal({ coefficient: quotient.toString(), scale: decimalPlaces });
}

export function formatDecimalFixed(value, decimalPlaces = 2) {
  if (!Number.isInteger(decimalPlaces) || decimalPlaces < 0 || decimalPlaces > 100) {
    throw new DecimalValidationError("Decimal places must be an integer between 0 and 100.", decimalPlaces);
  }
  const parsed = parseDecimal(value);
  const coefficient = BigInt(parsed.coefficient);
  const negative = coefficient < 0n;
  const absolute = negative ? -coefficient : coefficient;
  let scaled;
  if (parsed.scale > decimalPlaces) {
    const divisor = 10n ** BigInt(parsed.scale - decimalPlaces);
    scaled = (absolute + divisor / 2n) / divisor;
  } else {
    scaled = absolute * (10n ** BigInt(decimalPlaces - parsed.scale));
  }
  const factor = 10n ** BigInt(decimalPlaces);
  const integerPart = (scaled / factor).toString();
  const fractionPart = decimalPlaces > 0
    ? (scaled % factor).toString().padStart(decimalPlaces, "0")
    : "";
  const sign = negative && scaled !== 0n ? "-" : "";
  return decimalPlaces > 0
    ? `${sign}${integerPart}.${fractionPart}`
    : `${sign}${integerPart}`;
}
