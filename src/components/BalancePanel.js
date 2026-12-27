import React, { useEffect, useState } from "react";
import { calculatePortfolio } from "../domain/portfolio";
import { buildPortfolioAssetView, getPortfolioStatusCounts } from "../domain/portfolioView";
import { formatDecimalFixed } from "../domain/decimal";
import { createPortfolioCsv, downloadPortfolioCsv } from "../domain/portfolioExport";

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
      {portfolio.topHoldingSymbol && (
        <p style={{ margin: "8px 0 0", color: "#cbd5e1", fontSize: "12px" }}>
          Largest priced holding: {portfolio.topHoldingSymbol} ({formatDecimalFixed(portfolio.topHoldingAllocationPercent, 2)}%)
        </p>
      )}
      {!portfolio.isComplete && (
        <p style={{ margin: 0, color: "#fbbf24", fontSize: "12px" }}>
          Partial estimate. Unpriced: {portfolio.unpricedSymbols.join(", ") || "none"}.
          {portfolio.invalidSymbols.length > 0 ? ` Invalid: ${portfolio.invalidSymbols.join(", ")}.` : ""}
        </p>
      )}
    </div>
  );
}

export default function BalancePanel({
  accountId,
  balance,
  prices = {},
  pricesError = "",
  pricesFetchedAt = null,
  tokenLogos = {},
  onRequestDemoFunds,
  error,
  onRetry,
  onRetryPrices,
  faucetPending = false,
  balanceMutationPending = false,
  faucetError = "",
  faucetSuccess = "",
}) {
  const [assetQuery, setAssetQuery] = useState("");
  const [assetSort, setAssetSort] = useState("symbol");
  const [hideZeroBalances, setHideZeroBalances] = useState(false);
  const [valuationFilter, setValuationFilter] = useState("all");
  const [portfolioExportError, setPortfolioExportError] = useState("");
  useEffect(() => {
    setAssetQuery("");
    setAssetSort("symbol");
    setHideZeroBalances(false);
    setValuationFilter("all");
    setPortfolioExportError("");
  }, [accountId]);
  const portfolio = calculatePortfolio(balance && balance.balances, prices);
  const visibleAssets = buildPortfolioAssetView(portfolio.assets, assetQuery, assetSort, hideZeroBalances, valuationFilter);
  const valuationCounts = getPortfolioStatusCounts(portfolio.assets);
  const fetchedAtDate = Number.isFinite(pricesFetchedAt) ? new Date(pricesFetchedAt) : null;
  const hasValidFetchedAtDate = fetchedAtDate !== null && Number.isFinite(fetchedAtDate.getTime());

  function exportVisibleAssets() {
    try {
      downloadPortfolioCsv(createPortfolioCsv(visibleAssets));
      setPortfolioExportError("");
    } catch (exportError) {
      setPortfolioExportError(exportError && typeof exportError.message === "string" && exportError.message ? exportError.message : "Unable to export portfolio.");
    }
  }

  return (
    <section aria-labelledby="wallet-balances-heading">
      <h2 id="wallet-balances-heading" style={{ marginBottom: "15px" }}>Balances</h2>
      {balance ? (
        <>
          {error && (
            <div role="alert" style={{ marginBottom: "12px", color: "#fca5a5" }}>
              <p>Balance refresh failed: {error}</p>
              <p>Showing the last successfully loaded balances.</p>
              <button type="button" onClick={onRetry}>Retry balance loading</button>
            </div>
          )}
          {!error && onRetry && (
            <button type="button" onClick={onRetry}>Refresh balances</button>
          )}
          <PortfolioSummary portfolio={portfolio} />
          {hasValidFetchedAtDate && (
            <p role="status" style={{ margin: "0 0 12px", color: "#94a3b8", fontSize: "12px" }}>
              Market feed last fetched:{" "}
              <time dateTime={fetchedAtDate.toISOString()}>
                {fetchedAtDate.toLocaleString()}
              </time>
            </p>
          )}
          {!pricesError && onRetryPrices && (
            <button type="button" onClick={onRetryPrices}>Refresh market data</button>
          )}
          {pricesError && (
            <div role="alert" style={{ marginBottom: "12px", color: "#fca5a5" }}>
              <p>Market data refresh failed: {pricesError}</p>
              {Object.keys(prices || {}).length > 0 && <p>Showing the last successful prices; estimates may be out of date.</p>}
              <button type="button" onClick={onRetryPrices}>Retry market data</button>
            </div>
          )}
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", margin: "14px 0" }}>
            <label style={{ flex: "1 1 150px" }}>
              Search assets
              <input
                type="search"
                aria-label="Search portfolio assets"
                maxLength={256}
                value={assetQuery}
                onChange={(event) => setAssetQuery(event.target.value)}
                placeholder="Search symbol or name"
                style={{ display: "block", width: "100%", boxSizing: "border-box", padding: "9px", marginTop: "4px" }}
              />
            </label>
            {assetQuery && (
              <button
                type="button"
                onClick={() => setAssetQuery("")}
                aria-label="Clear portfolio search"
                style={{ alignSelf: "end", marginBottom: "4px" }}
              >
                Clear search
              </button>
            )}
            <label>
              Sort assets
              <select
                aria-label="Sort portfolio assets"
                value={assetSort}
                onChange={(event) => setAssetSort(event.target.value)}
                style={{ display: "block", padding: "9px", marginTop: "4px" }}
              >
                <option value="symbol">Symbol A–Z</option>
                <option value="name">Name A–Z</option>
                <option value="balance">Largest balance</option>
                <option value="value">Highest USD value</option>
                <option value="allocation">Largest portfolio allocation</option>
              </select>
            </label>
            <label>
              Valuation status
              <select
                aria-label="Filter by valuation status"
                value={valuationFilter}
                onChange={(event) => setValuationFilter(event.target.value)}
                style={{ display: "block", padding: "9px", marginTop: "4px" }}
              >
                <option value="all">All holdings ({valuationCounts.all})</option>
                <option value="priced">Priced only ({valuationCounts.priced})</option>
                <option value="unpriced">Unpriced only ({valuationCounts.unpriced})</option>
                <option value="invalid">Invalid balances only ({valuationCounts.invalid})</option>
              </select>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", paddingTop: "18px" }}>
              <input
                type="checkbox"
                aria-label="Hide zero balances"
                checked={hideZeroBalances}
                onChange={(event) => setHideZeroBalances(event.target.checked)}
              />
              Hide zero balances
            </label>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
            <button type="button" onClick={exportVisibleAssets} disabled={!visibleAssets.length}>
              Export visible assets (CSV)
            </button>
            {(assetQuery || assetSort !== "symbol" || hideZeroBalances || valuationFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setAssetQuery("");
                  setAssetSort("symbol");
                  setHideZeroBalances(false);
                  setValuationFilter("all");
                }}
                aria-label="Reset portfolio filters"
              >
                Reset filters
              </button>
            )}
          </div>
          {portfolioExportError && <p role="alert">{portfolioExportError}</p>}
          <p role="status" aria-live="polite" style={{ margin: "0 0 10px", color: "#94a3b8", fontSize: "12px" }}>
            Showing {visibleAssets.length} of {portfolio.assets.length} holdings
          </p>
          {visibleAssets.length > 0 ? (
            <div style={{ display: "grid", gap: "15px" }}>
              {visibleAssets.map((asset) => {
                const { symbol, amount, valueUsd } = asset;
                const formattedUsd = valueUsd === null ? null : formatDecimalFixed(valueUsd, 2);
                const logoUrl = tokenLogos
                  && Object.prototype.hasOwnProperty.call(tokenLogos, symbol)
                  && typeof tokenLogos[symbol] === "string"
                  ? tokenLogos[symbol]
                  : "";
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
                      {logoUrl ? (
                        <img
                          src={logoUrl}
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
                    <div style={{ textAlign: "right" }}>
                      {amount === null ? (
                        <p role="alert" style={{ margin: 0, color: "#fca5a5" }}>Invalid balance</p>
                      ) : formattedUsd !== null ? (
                        <p style={{ margin: 0, color: "#10b981" }}>≈ ${formattedUsd}</p>
                      ) : (
                        <p style={{ margin: 0, color: "#94a3b8" }}>Price unavailable</p>
                      )}
                      {asset.allocationPercent !== null && (
                        <>
                          <p style={{ margin: "4px 0 0", color: "#94a3b8", fontSize: "11px" }}>
                            {formatDecimalFixed(asset.allocationPercent, 2)}% of priced portfolio
                          </p>
                          <div
                            role="meter"
                            aria-label={`${symbol} portfolio allocation`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Number(asset.allocationPercent)}
                            style={{ width: "110px", height: "5px", background: "#334155", borderRadius: "5px", marginTop: "5px", overflow: "hidden" }}
                          >
                            <div style={{ width: `${asset.allocationPercent}%`, height: "100%", background: "#10b981" }} />
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p role="status">No holdings match the selected filters.</p>
          )}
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
        disabled={faucetPending || balanceMutationPending}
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
        {faucetPending ? "Requesting…" : balanceMutationPending ? "Updating balance…" : "Request demo funds"}
      </button>
    </section>
  );
}
