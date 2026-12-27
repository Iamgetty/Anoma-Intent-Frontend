import React, { useState } from "react";

export default function CopyableIdentifier({ value, label = "Record ID" }) {
  const [status, setStatus] = useState("");

  const identifier = typeof value === "string" || typeof value === "number" ? String(value) : "";
  if (!identifier.trim()) return null;

  async function copyIdentifier() {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        throw new Error("Clipboard access is unavailable.");
      }
      await navigator.clipboard.writeText(identifier);
      setStatus("Copied");
    } catch (error) {
      setStatus(error && typeof error.message === "string" && error.message ? error.message : "Unable to copy identifier.");
    }
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "6px", flexWrap: "wrap" }}>
      <code aria-label={label} style={{ fontSize: "11px", color: "#cbd5e1", overflowWrap: "anywhere" }}>{identifier}</code>
      <button type="button" aria-label={`Copy ${label}: ${identifier}`} onClick={copyIdentifier} style={{ fontSize: "11px" }}>Copy ID</button>
      {status && <span role="status" aria-live="polite" style={{ fontSize: "11px", color: "#94a3b8" }}>{status}</span>}
    </div>
  );
}
