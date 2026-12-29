import React from "react";
import EvmWalletPanel from "./components/EvmWalletPanel";

export default function App() {
  return (
    <div style={{
      fontFamily: "Inter, system-ui, sans-serif",
      backgroundColor: "#0f172a",
      color: "white",
      minHeight: "100vh",
      display: "flex",
      justifyContent: "center",
    }}>
      <EvmWalletPanel />
    </div>
  );
}
