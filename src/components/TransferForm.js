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

export default function TransferForm({
  recipient,
  onRecipientChange,
  token,
  onTokenChange,
  amount,
  onAmountChange,
  availableBalance,
  balanceError = "",
  onRetryBalance,
  balanceAsset,
  prices,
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
      <h2 id="transfer-form-heading">Send Tokens</h2>
      <p id="transfer-backend-limit" style={{ color: "#cbd5e1", fontSize: "13px", lineHeight: 1.5 }}>
        Demo backend only: transfers update the in-memory demo ledger. No on-chain transaction is submitted.
      </p>
      <form aria-labelledby="transfer-form-heading" aria-describedby="transfer-backend-limit" onSubmit={onSubmit}>
        <input
          type="text"
          aria-label="Recipient account ID"
          placeholder="Recipient (bob)"
            maxLength={256}
          value={recipient}
          onChange={(event) => onRecipientChange(event.target.value)}
          style={fieldStyle}
          required
          disabled={isPending}
        />
        <select
          aria-label="Transfer asset"
          value={token}
          onChange={(event) => onTokenChange(event.target.value)}
          style={fieldStyle}
          disabled={isPending}
        >
          {tokenSymbols.map((symbol) => <option key={symbol} value={symbol}>{symbol}</option>)}
        </select>
        <DecimalAmountInput label="Transfer amount" value={amount} onChange={onAmountChange} style={fieldStyle} disabled={isPending} describedBy="transfer-available-balance" />
        <AvailableBalanceHint id="transfer-available-balance" asset={balanceAsset || token} amount={availableBalance} />
        {!balanceError && onRetryBalance && <button type="button" onClick={onRetryBalance} disabled={isPending}>Refresh balance</button>}
        {balanceError && (
          <div role="alert">
            <p>Balance refresh failed: {balanceError}. The last balance may be stale.</p>
            {onRetryBalance && <button type="button" onClick={onRetryBalance}>Retry balance loading</button>}
          </div>
        )}
        <EstimatedUsdHint amount={amount} asset={balanceAsset || token} prices={prices} />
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
            backgroundColor: "#3b82f6",
            color: "white",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          {pending ? "Sending…" : balanceMutationPending ? "Updating balance…" : "Send"}
        </button>
      </form>
    </section>
  );
}
