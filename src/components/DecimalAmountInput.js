import React from "react";

export default function DecimalAmountInput({
  value,
  onChange,
  label,
  placeholder = "Amount",
  style,
  required = true,
}) {
  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      spellCheck={false}
      aria-label={label}
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      style={style}
      required={required}
    />
  );
}
