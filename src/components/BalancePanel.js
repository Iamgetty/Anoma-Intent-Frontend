import React, { useState } from "react";
import { calculatePortfolio } from "../domain/portfolio";
import { buildPortfolioAssetView } from "../domain/portfolioView";
import { formatDecimalFixed } from "../domain/decimal";

function PortfolioSummary({ portfolio }) {
  if (portfolio.pricedValueUsd === null) {
    return (
      <div aria-label="Portfolio valuation" style={{ background: "#1e293b", padding: "16px", borderRadius: "12px", marginBottom: "15px" }}>
        <p style={{ margin: 0, color: "#94a3b8" }}>Portfolio valuation unavailable</p>
        <p style={{ margin: 0, color: "#94a3b8" }}>No valid priced assets are available for an estimate.</p>
      </div>
    );
  }
  return (
    <div aria-label="Portfolio valuation" style={{ background: "#1e293b", padding: "16px", borderRadius: "12px", marginBottom: "15px" }}>
      <p style={{ margin: 0, color: "#94a3b8" }}>
        {portfolio.isComplete ? "Estimated portfolio value" : "Estimated value of priced assets"}
      </p>
      <p style={{ margin: "6px 0", fontSize: "24px", fontWeight: "bold" }}>${formatDecimalFixed(portfolio.pricedValueUsd, 2)} USD</p>
      {!portfolio.isComplete && (
        <p style={{ margin: 0, color: "#fbbf24", fontSize: "12px" }}>
          Partial estimate. Unpriced: {portfolio.unpricedSymbols.join(", ") || "none"}.
          {portfolio.invalidSymbols.length > 0 ? ` Invalid: ${portfolio.invalidSymbols.join(", ")}.` : ""}
        </p>
      )}
    </div>
  );
}

export default function BalancePanel({ balance, prices = {}, pricesError = "", tokenLogos, onRequestDemoFunds, error, onRetry, faucetPending = false, faucetError = "", faucetSuccess = "" }) {
  const [assetQuery, setAssetQuery] = useState("");
  const [assetSort, setAssetSort] = useState("symbol");
  const portfolio = calculatePortfolio(balance && balance.balances, prices);
  const visibleAssets = buildPortfolioAssetView(portfolio.assets, assetQuery, assetSort);
  return (
    <section aria-labelledby="wallet-balances-heading">
      <h2 id="wallet-balances-heading" style={{ marginBottom: "15px" }}>Balances</h2>
      {balance ? (
        <>
        <PortfolioSummary portfolio={portfolio} />
        {pricesError && (
          <div role="alert" style={{ marginBottom: "12px", color: "#fca5a5" }}>
            <p>Market data unavailable: {pricesError}</p>
            <button type="button" onClick={onRetry}>Retry market data</button>
          </div>
        )}
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", margin: "14px 0" }}>
          <label style={{ flex: "1 1 150px" }}>
            Search assets
            <input
              type="search"
              aria-label="Search portfolio assets"
              value={assetQuery}
              onChange={(event) => setAssetQuery(event.target.value)}
              placeholder="Search symbol"
              style={{ display: "block", width: "100%", boxSizing: "border-box", padding: "9px", marginTop: "4px" }}
            />
          </label>
          <label>
            Sort assets
            <select aria-label="Sort portfolio assets" value={assetSort} onChange={(event) => setAssetSort(event.target.value)} style={{ display: "block", padding: "9px", marginTop: "4px" }}>
              <option value="symbol">Symbol A–Z</option>
              <option value="balance">Largest balance</option>
              <option value="value">Highest USD value</option>
            </select>
          </label>
        </div>
        {visibleAssets.length > 0 ? (
          <div style={{ display: "grid", gap: "15px" }}>
            {visibleAssets.map((asset) => {
              const { symbol, amount, valueUsd } = asset;
              const formattedUsd = valueUsd === null ? null : formatDecimalFixed(valueUsd, 2);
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
                        style={{ width: "35px", height: "35px", borderRadius: "50%", marginRight: "12px" }}
                      />
                    ) : null}
                    <div>
                      <p style={{ margin: 0, fontWeight: "bold" }}>{symbol}</p>
                      <p style={{ margin: 0, color: "#94a3b8" }}>{amount === null ? "—" : amount}</p>
                    </div>
                  </div>
                  {amount === null ? (
                    <p role="alert" style={{ margin: 0, color: "#fca5a5" }}>Invalid balance</p>
                  ) : formattedUsd !== null ? (
                    <p style={{ margin: 0, color: "#10b981" }}>≈ ${formattedUsd}</p>
                  ) : (
                    <p style={{ margin: 0, color: "#94a3b8" }}>Price unavailable</p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p role="status">No assets match your search.</p>
        )} { useState } from "react";
import { calculatePortfolio } from "../domain/portfolio";
import { buildPortfolioAssetView } from "../domain/portfolioView";
import { formatDecimalFixed } from "../domain/decimal";

function PortfolioSummary({ portfolio }) {
  if (portfolio.pricedValueUsd === null) {
    return (
      <div aria-label="Portfolio valuation" style={{ background: "#1e293b", padding: "16px", borderRadius: "12px", marginBottom: "15px" }}>
        <p style={{ margin: 0, color: "#94a3b8" }}>Portfolio valuation unavailable</p>
        <p style={{ margin: 0, color: "#94a3b8" }}>No valid priced assets are available for an estimate.</p>
      </div>
    );
  }
  return (
    <div aria-label="Portfolio valuation" style={{ background: "#1e293b", padding: "16px", borderRadius: "12px", marginBottom: "15px" }}>
      <p style={{ margin: 0, color: "#94a3b8" }}>
        {portfolio.isComplete ? "Estimated portfolio value" : "Estimated value of priced assets"}
      </p>
      <p style={{ margin: "6px 0", fontSize: "24px", fontWeight: "bold" }}>${formatDecimalFixed(portfolio.pricedValueUsd, 2)} USD</p>
      {!portfolio.isComplete && (
        <p style={{ margin: 0, color: "#fbbf24", fontSize: "12px" }}>
          Partial estimate. Unpriced: {portfolio.unpricedSymbols.join(", ") || "none"}.
          {portfolio.invalidSymbols.length > 0 ? ` Invalid: ${portfolio.invalidSymbols.join(", ")}.` : ""}
        </p>
      )}
    </div>
  );
}

export default function BalancePanel({ balance, prices = {}, pricesError = "", tokenLogos, onRequestDemoFunds, error, onRetry, faucetPending = false, faucetError = "", faucetSuccess = "" }) {
  const [assetQuery, setAssetQuery] = useState("");
  const [assetSort, setAssetSort] = useState("symbol");
  const portfolio = calculatePortfolio(balance && balance.balances, prices);
  const visibleAssets = buildPortfolioAssetView(portfolio.assets, assetQuery, assetSort);
  return (
    <section aria-labelledby="wallet-balances-heading">
      <h2 id="wallet-balances-heading" style={{ marginBottom: "15px" }}>Balances</h2>
      {balance ? (
        <>
        <PortfolioSummary portfolio={portfolio} />
        {pricesError && (
          <div role="alert" style={{ marginBottom: "12px", color: "#fca5a5" }}>
            <p>Market data unavailable: {pricesError}</p>
            <button type="button" onClick={onRetry}>Retry market data</button>
          </div>
        )}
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
        </>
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
