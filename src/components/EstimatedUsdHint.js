import React from "react";
import { formatDecimalFixed } from "../domain/decimal";
import { estimateUsdValue } from "../domain/usdEstimate";

export default function EstimatedUsdHint({ amount, asset, prices }) {
  if (typeof amount !== "string" || !amount.trim()) return null;
  const value = estimateUsdValue(amount, asset, prices);
  return (
    <p role="note" aria-live="polite" aria-atomic="true" aria-label={`${asset || "Selected asset"} USD estimate`} style={{ margin: "-4px 0 10px", color: "#94a3b8", fontSize: "12px" }}>
      {value === null
        ? "USD estimate unavailable"
        : `Estimated value: ≈ $${formatDecimalFixed(value, 2)} USD`}
    </p>
  );
}
