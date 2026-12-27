import React, { useEffect, useRef, useState } from "react";

export default function CopyableIdentifier({ value, label = "Record ID" }) {
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const requestIdRef = useRef(0);

  const identifier = typeof value === "string" || typeof value === "number" ? String(value) : "";
  useEffect(() => {
    requestIdRef.current += 1;
    setStatus("");
    setPending(false);
    return () => {
      requestIdRef.current += 1;
    };
  }, [identifier]);

  if (!identifier.trim()) return null;

  async function copyIdentifier() {
    if (pending) return;
    const requestId = ++requestIdRef.current;
    setPending(true);
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        throw new Error("Clipboard access is unavailable.");
      }
      await navigator.clipboard.writeText(identifier);
      if (requestId === requestIdRef.current) setStatus("Copied");
    } catch (error) {
      if (requestId === requestIdRef.current) {
        setStatus(error && typeof error.message === "string" && error.message ? error.message : "Unable to copy identifier.");
      }
    } finally {
      if (requestId === requestIdRef.current) setPending(false);
    }
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "6px", flexWrap: "wrap" }}>
      <code aria-label={label} style={{ fontSize: "11px", color: "#cbd5e1", overflowWrap: "anywhere" }}>{identifier}</code>
      <button type="button" aria-label={`Copy ${label}: ${identifier}`} onClick={copyIdentifier} disabled={pending} style={{ fontSize: "11px" }}>{pending ? "Copying…" : "Copy ID"}</button>
      {status && <span role="status" aria-live="polite" style={{ fontSize: "11px", color: "#94a3b8" }}>{status}</span>}
    </div>
  );
}
