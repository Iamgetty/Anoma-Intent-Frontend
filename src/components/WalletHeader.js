import React from "react";

export default function WalletHeader({ user, onUserChange, onCopy }) {
  return (
    <header style={{ textAlign: "center", padding: "20px" }}>
      <h1 style={{ margin: "10px 0" }}>Intent Wallet</h1>
      <p
        role="status"
        style={{
          margin: "8px 0 0",
          padding: "10px 12px",
          borderRadius: "8px",
          background: "#78350f",
          color: "#fef3c7",
          fontSize: "13px",
          lineHeight: 1.5,
        }}
      >
        DEMO MODE — balances, transfers and intents are simulated. No real assets are held.
      </p>
      <div
        style={{
          background: "#1e293b",
          padding: "10px 15px",
          borderRadius: "12px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginTop: "10px",
        }}
      >
        <select
          aria-label="Account ID"
          value={user}
          onChange={(event) => onUserChange(event.target.value)}
          style={{
            background: "transparent",
            color: "white",
            border: "none",
            fontSize: "16px",
          }}
        >
          <option value="alice">Alice</option>
          <option value="bob">Bob</option>
        </select>
        <button
          onClick={onCopy}
          style={{
            marginLeft: "10px",
            background: "#3b82f6",
            border: "none",
            padding: "6px 12px",
            borderRadius: "8px",
            cursor: "pointer",
            color: "white",
            fontWeight: "bold",
          }}
        >
          Copy account ID
        </button>
      </div>
    </header>
  );
}
