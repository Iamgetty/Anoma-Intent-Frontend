import React, { useRef, useState } from "react";
import EvmWalletPanel from "./components/EvmWalletPanel";
import BitcoinWalletPanel from "./components/BitcoinWalletPanel";

const WALLET_FAMILIES = Object.freeze([
  { id: "evm", label: "EVM" },
  { id: "bitcoin", label: "Bitcoin" },
]);

export default function App() {
  const [activeFamily, setActiveFamily] = useState("evm");
  const tabRefs = useRef({});

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % WALLET_FAMILIES.length;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + WALLET_FAMILIES.length) % WALLET_FAMILIES.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = WALLET_FAMILIES.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextFamily = WALLET_FAMILIES[nextIndex];
    setActiveFamily(nextFamily.id);
    tabRefs.current[nextFamily.id]?.focus();
  }
  return (
    <div style={{
      fontFamily: "Inter, system-ui, sans-serif",
      backgroundColor: "#0f172a",
      color: "white",
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
    }}>
      <nav aria-label="Wallet networks" style={{ width: "100%", maxWidth: "480px", padding: "12px 18px 0", boxSizing: "border-box" }}>
        <div role="tablist" aria-label="Wallet networks" aria-orientation="horizontal" style={{ display: "flex", gap: "8px", background: "#1e293b", padding: "6px", borderRadius: "12px" }}>
          {WALLET_FAMILIES.map((family, index) => (
            <button
              key={family.id}
              ref={(node) => { tabRefs.current[family.id] = node; }}
              type="button"
              role="tab"
              tabIndex={activeFamily === family.id ? 0 : -1}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              id={`wallet-family-tab-${family.id}`}
              aria-selected={activeFamily === family.id}
              aria-controls={`wallet-family-panel-${family.id}`}
              onClick={() => setActiveFamily(family.id)}
              style={{
                flex: 1,
                border: 0,
                borderRadius: "8px",
                padding: "10px",
                color: "white",
                background: activeFamily === family.id ? "#2563eb" : "transparent",
                fontWeight: activeFamily === family.id ? 700 : 400,
                cursor: "pointer",
              }}
            >
              {family.label}
            </button>
          ))}
        </div>
      </nav>
      <div id="wallet-family-panel-evm" role="tabpanel" aria-labelledby="wallet-family-tab-evm" hidden={activeFamily !== "evm"} style={{ width: "100%", display: activeFamily === "evm" ? "flex" : "none", justifyContent: "center" }}>
        <EvmWalletPanel />
      </div>
      <div id="wallet-family-panel-bitcoin" role="tabpanel" aria-labelledby="wallet-family-tab-bitcoin" hidden={activeFamily !== "bitcoin"} style={{ width: "100%", display: activeFamily === "bitcoin" ? "flex" : "none", justifyContent: "center" }}>
        <BitcoinWalletPanel />
      </div>
    </div>
  );
}
