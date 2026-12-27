import React from "react";
import { compareDecimals, formatDecimal } from "../domain/decimal";

export default function AvailableBalanceHint({ asset, amount, id }) {
  let formattedAmount = null;
  if (amount !== null && amount !== undefined && asset) {
    try {
      if (compareDecimals(amount, "0") >= 0) formattedAmount = formatDecimal(amount);
    } catch {
      formattedAmount = null;
    }
  }

  return (
    <p id={id} role="note" aria-label={`${asset || "Selected asset"} available balance`} style={{ margin: "-4px 0 10px", color: "#94a3b8", fontSize: "12px" }}>
      {formattedAmount === null
        ? `Available ${asset || "asset"} balance unavailable`
        : `Available: ${formattedAmount} ${asset}`}
    </p>
  );
}
