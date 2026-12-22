import React from "react";
import { compareDecimals, formatDecimal, formatDecimalFixed, multiplyDecimals } from "../domain/decimal";

export default function BalancePanel({ balance, getPriceUSD, tokenLogos, onRequestDemoFunds, error, onRetry, faucetPending = false, faucetError = "", faucetSuccess = "" }) {
  return (
    <section aria-labelledby="wallet-balances-heading">
      <h2 id="wallet-balances-heading" style={{ marginBottom: "15px" }}>Balances</h2>
      {balance ? (
        <div style={{ display: "grid", gap: "15px" }}>
          {Object.entries(balance.balances || {}).map(([symbol, rawAmount]) => {
            let normalizedAmount = null;
            try {
              if (compareDecimals(rawAmount, "0") >= 0) normalizedAmount = formatDecimal(rawAmount);
            } catch {
              normalizedAmount = null;
            }
            const priceUsd = getPriceUSD(symbol);
            const hasPrice = priceUsd !== null && Number.isFinite(priceUsd) && priceUsd >= 0;
            let formattedUsd = null;
            if (hasPrice && normalizedAmount !== null) {
              try {
                formattedUsd = formatDecimalFixed(multiplyDecimals(normalizedAmount, String(priceUsd)), 2);
              } catch {
                formattedUsd = null;
              }
            }
            return (
              <div
                key={symbol}
                aria-label={`${symbol} balance`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  background: "#1e293b",
                  padding: "15px",
                  borderRadius: "15px",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center" }}>
                  {tokenLogos[symbol] ? (
                    <img
                      src={tokenLogos[symbol]}
                      alt=""
                      aria-hidden="true"
                      style={{
                        width: "35px",
                        height: "35px",
                        borderRadius: "50%",
                        marginRight: "12px",
                      }}
                    />
                  ) : null}
                  <div>
                    <p style={{ margin: 0, fontWeight: "bold" }}>{symbol}</p>
                    <p style={{ margin: 0, color: "#94a3b8" }}>{normalizedAmount === null ? "—" : normalizedAmount}</p>
                  </div>
                </div>
                {normalizedAmount === null ? (
                  <p role="alert" style={{ margin: 0, color: "#fca5a5" }}>Invalid balance</p>
                ) : formattedUsd !== null ? (
                  <p style={{ margin: 0, color: "#10b981" }}>
                    ≈ ${formattedUsd}
                  </p>
                ) : (
                  <p style={{ margin: 0, color: "#94a3b8" }}>Price unavailable</p>
                )}
              </div>
            );
          })}
        </div>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <button type="button" onClick={onRetry}>Retry balance loading</button>
        </div>
      ) : (
        <p role="status">Loading balances…</p>
      )}
      {faucetError && <p role="alert">{faucetError}</p>}
      {faucetSuccess && <p role="status">{faucetSuccess}</p>}
      <button
        type="button"
        onClick={onRequestDemoFunds}
        disabled={faucetPending}
        style={{
          marginTop: "20px",
          width: "100%",
          padding: "12px",
          borderRadius: "10px",
          border: "none",
          backgroundColor: "#10b981",
          color: "white",
          fontWeight: "bold",
          cursor: "pointer",
        }}
      >
        {faucetPending ? "Requesting…" : "Request demo funds"}
      </button>
    </section>
  );
}
