import React from "react";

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

export default function ActivityHistory({ transactions = [], intents = [], transactionsError, intentsError, onRetry }) {
  return (
    <section aria-labelledby="activity-history-heading">
      <h2 id="activity-history-heading">Transactions &amp; Intents</h2>
      <h3 style={{ marginTop: "15px" }}>Sent/Received</h3>
      {transactionsError ? (
        <div role="alert">
          <p>{transactionsError}</p>
          <button type="button" onClick={onRetry}>Retry activity loading</button>
        </div>
      ) : transactions.length > 0 ? (
        <ul aria-label="Transfers" style={{ listStyle: "none", padding: 0 }}>
          {transactions.map((transaction, index) => (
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
              <span>{transaction.from} → {transaction.to}</span>
              <span>{transaction.amount} {transaction.token}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p>No transactions yet</p>
      )}
      <h3 style={{ marginTop: "20px" }}>Intents</h3>
      {intentsError ? (
        <div role="alert">
          <p>{intentsError}</p>
          <button type="button" onClick={onRetry}>Retry activity loading</button>
        </div>
      ) : intents.length > 0 ? (
        <ul aria-label="Intents" style={{ listStyle: "none", padding: 0 }}>
          {intents.map((intent, index) => (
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
              {intent.maker} wants to swap {intent.amount} {intent.from_asset} → {intent.to_asset}
            </li>
          ))}
        </ul>
      ) : (
        <p>No intents yet</p>
      )}
    </section>
  );
}
