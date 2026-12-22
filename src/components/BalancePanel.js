import React from "react";
import { formatDecimalFixed } from "../domain/decimal";
import { calculatePortfolioValuation } from "../domain/portfolio";

export default function BalancePanel({ balance, getPriceUSD, tokenLogos, onRequestDemoFunds }) {
  return (
    <section aria-labelledby="wallet-balances-heading">
      <h2 id="wallet-balances-heading" style={{ marginBottom: "15px" }}>Balances</h2>
      {balance ? (() => {
        const portfolio = calculatePortfolioValuation(balance.balances || {}, getPriceUSD);
        return (
          <>
            <p aria-live="polite" style={{ color: "#94a3b8", marginBottom: "14px" }}>
              {portfolio.complete
                ? `Approximate portfolio value: $${portfolio.totalFormatted}`
                : `Partial estimate: $${portfolio.knownSubtotalFormatted} · incomplete market coverage`}
            </p>
            <div style={{ display: "grid", gap: "15px" }}>
              {portfolio.assets.map(({ symbol, amount: rawAmount, valueUsd }) => {
                const formattedUsd = valueUsd === null ? null : formatDecimalFixed(valueUsd, 2);
                return (
                  <div key={symbol} aria-label={`${symbol} balance`} style={{
                    display: "flex", alignItems: "center", background: "#1e293b",
                    padding: "15px", borderRadius: "15px", justifyContent: "space-between",
                  }}>
                    <div style={{ display: "flex", alignItems: "center" }}>
                      {tokenLogos[symbol] ? <img src={tokenLogos[symbol]} alt="" aria-hidden="true"
                        style={{ width: "35px", height: "35px", borderRadius: "50%", marginRight: "12px" }} /> : null}
                      <div>
                        <p style={{ margin: 0, fontWeight: "bold" }}>{symbol}</p>
                        <p style={{ margin: 0, color: "#94a3b8" }}>{rawAmount}</p>
                      </div>
                    </div>
                    {formattedUsd !== null
                      ? <p style={{ margin: 0, color: "#10b981" }}>≈ $${formattedUsd}</p>
                      : <p style={{ margin: 0, color: "#94a3b8" }}>Price unavailable</p>}
                  </div>
                );
              })}
            </div>
          </>
        );
      })() : (
        <p role="status">Loading balances…</p>
      )}
      <button
        type="button"
        onClick={onRequestDemoFunds}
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
        Request demo funds
      </button>
    </section>
  );
}
