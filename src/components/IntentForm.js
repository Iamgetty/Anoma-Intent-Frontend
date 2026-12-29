import React from "react";
import DecimalAmountInput from "./DecimalAmountInput";
import AvailableBalanceHint from "./AvailableBalanceHint";
import EstimatedUsdHint from "./EstimatedUsdHint";

const fieldStyle = {
  width: "100%",
  padding: "10px",
  marginBottom: "10px",
  borderRadius: "8px",
  border: "none",
};

export default function IntentForm({
  amount,
  onAmountChange,
  availableBalance,
  balanceError = "",
  onRetryBalance,
  prices,
  fromAsset,
  onFromAssetChange,
  toAsset,
  onToAssetChange,
  tokenSymbols,
  onSubmit,
  pending = false,
  balanceMutationPending = false,
  error = "",
  successMessage = "",
}) {
  const isPending = pending || balanceMutationPending;
  return (
    <section style={{ backgroundColor: "#1e293b", padding: "20px", borderRadius: "15px" }}>
      <h2 id="intent-form-heading">Create Intent</h2>
      <p id="intent-backend-limit" style={{ color: "#cbd5e1", fontSize: "13px", lineHeight: 1.5 }}>
        Demo backend only: creating an intent records a pending request. It does not return a solver quote, match liquidity, or execute a swap.
      </p>
      <form aria-labelledby="intent-form-heading" aria-describedby="intent-backend-limit" onSubmit={onSubmit}>
        <DecimalAmountInput label="Intent amount" value={amount} onChange={onAmountChange} style={fieldStyle} disabled={isPending} describedBy="intent-available-balance" />
        <AvailableBalanceHint id="intent-available-balance" asset={fromAsset} amount={availableBalance} />
        {!balanceError && onRetryBalance && <button type="button" onClick={onRetryBalance} disabled={isPending}>Refresh balance</button>}
        {balanceError && (
          <div role="alert">
            <p>Balance refresh failed: {balanceError}. The last balance may be stale.</p>
            {onRetryBalance && <button type="button" onClick={onRetryBalance}>Retry balance loading</button>}
          </div>
        )}
        <EstimatedUsdHint amount={amount} asset={fromAsset} prices={prices} />
        <select
          aria-label="Input asset"
          value={fromAsset}
          onChange={(event) => onFromAssetChange(event.target.value)}
          style={fieldStyle}
          disabled={isPending}
        >
          {tokenSymbols.map((symbol) => <option key={symbol} value={symbol}>{symbol}</option>)}
        </select>
        <select
          aria-label="Output asset"
          value={toAsset}
          onChange={(event) => onToAssetChange(event.target.value)}
          style={fieldStyle}
          disabled={isPending}
        >
          {tokenSymbols.map((symbol) => <option key={symbol} value={symbol}>{symbol}</option>)}
        </select>
        {error && <p role="alert">{error}</p>}
        {successMessage && <p role="status">{successMessage}</p>}
        <button
          type="submit"
          disabled={isPending || Boolean(balanceError)}
          style={{
            width: "100%",
            padding: "12px",
            borderRadius: "10px",
            border: "none",
            backgroundColor: "#f59e0b",
            color: "white",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          {pending ? "Creating…" : balanceMutationPending ? "Updating balance…" : "Create Intent"}
        </button>
      </form>
    </section>
  );
}
