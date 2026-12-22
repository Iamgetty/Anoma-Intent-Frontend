# Exact decimal arithmetic

The `src/domain/decimal.js` module represents decimal values as an integer coefficient and a decimal scale, using `BigInt` internally for exact arithmetic.

## Why it exists

Binary floating-point values cannot exactly represent many decimal fractions. Financial display, comparison and arithmetic should not silently accumulate rounding drift.

## Supported operations

- Parse plain base-10 strings or finite numbers.
- Normalize trailing fractional zeros.
- Format a parsed decimal without unnecessary zeros.
- Compare, add, subtract and multiply decimal values exactly.

## Boundaries

- Exponent notation and locale-specific separators are rejected.
- The module does not decide asset/token decimal precision.
- It does not round to a chain's required precision.
- It does not replace backend validation or authoritative accounting.
- Existing backend payloads continue using their currently integrated schema until a versioned API contract explicitly supports decimal strings.
