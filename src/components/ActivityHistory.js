import React, { useMemo, useState } from "react";
import { createActivityCsv, downloadActivityCsv } from "../domain/activityExport";

function transactionKey(transaction, index) {
  const stableId = transaction.id || transaction.hash || transaction.tx_hash;
  const timestamp = transaction.time || transaction.ts || transaction.created_at || "transaction";
  return stableId || `${timestamp}-${index}`;
}

function intentKey(intent, index) {
  const stableId = intent.id || intent.intent_id;
  const timestamp = intent.time || intent.created_at || "intent";
  return stableId || `${timestamp}-${index}`;
}


function formatTimestamp(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toLocaleString() : null;
}

function searchableText(record) {
  return Object.values(record || {})
    .filter((value) => value !== null && value !== undefined)
    .map((value) => typeof value === "object" ? JSON.stringify(value) : String(value))
    .join(" ")
    .toLocaleLowerCase();
}

export default function ActivityHistory({
  transactions = [],
  intents = [],
  transactionsError,
  intentsError,
  onRetry,
}) {
  const [query, setQuery] = useState("");
  const [exportError, setExportError] = useState("");
  function exportVisibleActivity() {
    try {
      downloadActivityCsv(createActivityCsv(filteredTransactions, filteredIntents));
      setExportError("");
    } catch (error) {
      setExportError(error.message || "Unable to export activity.");
    }
  }
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredTransactions = useMemo(
    () => transactions.filter((item) => searchableText(item).includes(normalizedQuery)),
    [transactions, normalizedQuery]
  );
  const filteredIntents = useMemo(
    () => intents.filter((item) => searchableText(item).includes(normalizedQuery)),
    [intents, normalizedQuery]
  );

  return (
    <section aria-labelledby="activity-history-heading">
      <h2 id="activity-history-heading">Transactions &amp; Intents</h2>
      <label htmlFor="activity-history-search" style={{ display: "block", margin: "14px 0 8px" }}>
        Search activity
      </label>
      <input
        id="activity-history-search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search addresses, assets, IDs…"
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: "11px",
          borderRadius: "8px",
          border: "1px solid #475569",
          backgroundColor: "#0f172a",
          color: "white",
        }}
      />
      <button type="button" onClick={exportVisibleActivity} disabled={!filteredTransactions.length && !filteredIntents.length} style={{ marginTop: "10px" }}>
        Export visible activity (CSV)
      </button>
      {exportError && <p role="alert">{exportError}</p>}
      <p role="status" aria-live="polite">
        Showing {filteredTransactions.length} of {transactions.length} transfers and {filteredIntents.length} of {intents.length} intents
      </p>
      <h3 style={{ marginTop: "15px" }}>Sent/Received</h3>
      {transactionsError ? (
        <div role="alert">
          <p>{transactionsError}</p>
          <button type="button" onClick={onRetry}>Retry activity loading</button>
        </div>
      ) : filteredTransactions.length > 0 ? (
        <ul aria-label="Transfers" style={{ listStyle: "none", padding: 0 }}>
          {filteredTransactions.map((transaction, index) => (
            <li
              key={transactionKey(transaction, index)}
              style={{
                backgroundColor: "#1e293b",
                padding: "12px",
                borderRadius: "10px",
                marginBottom: "10px",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <div>
                <span>{transaction.from} → {transaction.to}</span>
                {transaction.type && <p style={{ margin: "4px 0 0", color: "#94a3b8", fontSize: "12px" }}>{transaction.type}</p>}
                {formatTimestamp(transaction.time) && (
                  <time dateTime={transaction.time} style={{ display: "block", marginTop: "4px", color: "#94a3b8", fontSize: "12px" }}>
                    {formatTimestamp(transaction.time)}
                  </time>
                )}
              </div>
              <span>{transaction.amount} {transaction.token}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p>{transactions.length ? "No transfers match your search" : "No transactions yet"}</p>
      )}
      <h3 style={{ marginTop: "20px" }}>Intents</h3>
      {intentsError ? (
        <div role="alert">
          <p>{intentsError}</p>
          <button type="button" onClick={onRetry}>Retry activity loading</button>
        </div>
      ) : filteredIntents.length > 0 ? (
        <ul aria-label="Intents" style={{ listStyle: "none", padding: 0 }}>
          {filteredIntents.map((intent, index) => (
            <li
              key={intentKey(intent, index)}
              style={{
                backgroundColor: "#1e293b",
                padding: "12px",
                borderRadius: "10px",
                marginBottom: "10px",
                borderLeft: "4px solid #f59e0b",
              }}
            >
              <div>
                <p style={{ margin: 0 }}>{intent.maker} wants to swap {intent.amount} {intent.from_asset} → {intent.to_asset}</p>
                {intent.status && <p style={{ margin: "4px 0 0", color: "#fbbf24", fontSize: "12px" }}>Status: {intent.status}</p>}
                {formatTimestamp(intent.time) && (
                  <time dateTime={intent.time} style={{ display: "block", marginTop: "4px", color: "#94a3b8", fontSize: "12px" }}>
                    {formatTimestamp(intent.time)}
                  </time>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p>{intents.length ? "No intents match your search" : "No intents yet"}</p>
      )}
    </section>
  );
}
