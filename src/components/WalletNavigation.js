import React from "react";

const WALLET_TABS = Object.freeze(["home", "send", "create-intent", "history"]);

export default function WalletNavigation({ activeTab, onTabChange }) {
  return (
    <nav
      aria-label="Wallet sections"
      style={{
        display: "flex",
        justifyContent: "space-around",
        width: "100%",
        backgroundColor: "#1e293b",
        padding: "10px 0",
      }}
    >
      {WALLET_TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          aria-current={activeTab === tab ? "page" : undefined}
          onClick={() => onTabChange(tab)}
          style={{
            flex: 1,
            padding: "10px",
            border: "none",
            backgroundColor: activeTab === tab ? "#3b82f6" : "transparent",
            color: "white",
            fontWeight: activeTab === tab ? "bold" : "normal",
            cursor: "pointer",
          }}
        >
          {tab.toUpperCase()}
        </button>
      ))}
    </nav>
  );
}
