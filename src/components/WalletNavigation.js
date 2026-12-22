import React, { useRef } from "react";

const WALLET_TABS = Object.freeze(["home", "send", "create-intent", "history"]);

export default function WalletNavigation({ activeTab, onTabChange }) {
  const buttonRefs = useRef({});

  function handleKeyDown(event, tab) {
    const currentIndex = Math.max(0, WALLET_TABS.indexOf(tab));
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % WALLET_TABS.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + WALLET_TABS.length) % WALLET_TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = WALLET_TABS.length - 1;
    else return;

    event.preventDefault();
    const nextTab = WALLET_TABS[nextIndex];
    onTabChange(nextTab);
    buttonRefs.current[nextTab]?.focus();
  }

  return (
    <nav aria-label="Wallet sections">
      <div
        role="tablist"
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
          ref={(node) => { buttonRefs.current[tab] = node; }}
          id={`wallet-tab-${tab}`}
          type="button"
          role="tab"
          aria-selected={activeTab === tab}
          aria-controls={`wallet-panel-${tab}`}
          tabIndex={activeTab === tab ? 0 : -1}
          onClick={() => onTabChange(tab)}
          onKeyDown={(event) => handleKeyDown(event, tab)}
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
      </div>
    </nav>
  );
}
