import React from "react";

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
  fromAsset,
  onFromAssetChange,
  toAsset,
  onToAssetChange,
  tokenSymbols,
  onSubmit,
  pending = false,
  error = "",
  successMessage = "",
}) {
  return (
    <section style={{ backgroundColor: "#1e293b", padding: "20px", borderRadius: "15px" }}>
      <h2 id="intent-form-heading">Create Intent</h2>
      <form aria-labelledby="intent-form-heading" onSubmit={onSubmit}>
        <input
          type="number"
          aria-label="Intent amount"
          placeholder="Amount"
          min="0"
          step="any"
          value={amount}
          onChange={(event) => onAmountChange(event.target.value)}
          style={fieldStyle}
          required
        />
        <select
          aria-label="Input asset"
          value={fromAsset}
          onChange={(event) => onFromAssetChange(event.target.value)}
          style={fieldStyle}
        >
          {tokenSymbols.map((symbol) => <option key={symbol} value={symbol}>{symbol}</option>)}
        </select>
        <select
          aria-label="Output asset"
          value={toAsset}
          onChange={(event) => onToAssetChange(event.target.value)}
          style={fieldStyle}
        >
          {tokenSymbols.map((symbol) => <option key={symbol} value={symbol}>{symbol}</option>)}
        </select>
        {error && <p role="alert">{error}</p>}
        {successMessage && <p role="status">{successMessage}</p>}
        <button
          type="submit"
          disabled={pending}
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
          {pending ? "Creating…" : "Create Intent"}
        </button>
      </form>
    </section>
  );
}
