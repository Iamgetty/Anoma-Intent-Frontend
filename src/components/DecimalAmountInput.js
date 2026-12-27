import React from "react";
import { MAX_DECIMAL_LENGTH } from "../domain/decimal";

export default function DecimalAmountInput({
  value,
  onChange,
  label,
  placeholder = "Amount",
  style,
  required = true,
  disabled = false,
}) {
  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      spellCheck={false}
      maxLength={MAX_DECIMAL_LENGTH}
      aria-label={label}
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      style={style}
      required={required}
      disabled={disabled}
    />
  );
}
