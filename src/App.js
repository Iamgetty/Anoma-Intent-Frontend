import React, { useState } from "react";
import EvmWalletPanel from "./components/EvmWalletPanel";
import SolanaWalletPanel from "./components/SolanaWalletPanel";
import BitcoinWalletPanel from "./components/BitcoinWalletPanel";

const WALLET_FAMILIES = Object.freeze([
  { id: "evm", label: "EVM" },
  { id: "solana", label: "Solana" },
  { id: "bitcoin", label: "Bitcoin" },
]);

export default function App() {
  const [activeFamily, setActiveFamily] = useState("evm");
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
        <div role="tablist" aria-label="Wallet networks" style={{ display: "flex", gap: "8px", background: "#1e293b", padding: "6px", borderRadius: "12px" }}>
          {WALLET_FAMILIES.map((family) => (
            <button
              key={family.id}
              type="button"
              role="tab"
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
      <div id="wallet-family-panel-solana" role="tabpanel" aria-labelledby="wallet-family-tab-solana" hidden={activeFamily !== "solana"} style={{ width: "100%", display: activeFamily === "solana" ? "flex" : "none", justifyContent: "center" }}>
        <SolanaWalletPanel />
      </div>
      <div id="wallet-family-panel-bitcoin" role="tabpanel" aria-labelledby="wallet-family-tab-bitcoin" hidden={activeFamily !== "bitcoin"} style={{ width: "100%", display: activeFamily === "bitcoin" ? "flex" : "none", justifyContent: "center" }}>
        <BitcoinWalletPanel />
      </div>
    </div>
  );
}
