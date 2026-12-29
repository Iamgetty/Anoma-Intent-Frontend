import React, { useState } from "react";
import useEvmWallet from "../hooks/useEvmWallet";

const cardStyle = {
  background: "#1e293b",
  borderRadius: "14px",
  padding: "18px",
  marginBottom: "14px",
};
const fieldStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  borderRadius: "8px",
  border: "1px solid #475569",
  background: "#0f172a",
  color: "white",
  padding: "11px",
  marginTop: "6px",
  marginBottom: "12px",
};

function shortenAddress(address) {
  return address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "";
}

export default function EvmWalletPanel() {
  const wallet = useEvmWallet();
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [formError, setFormError] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const currentChain = wallet.chain;

  async function handleSend(event) {
    event.preventDefault();
    setFormError("");
    const result = await wallet.send({ to: recipient.trim(), amount: amount.trim() });
    if (result) {
      setRecipient("");
      setAmount("");
    } else {
      setFormError(wallet.error || "Wallet transaction was not submitted.");
    }
  }

  async function copyAddress() {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        throw new Error("Clipboard access is unavailable in this browser.");
      }
      await navigator.clipboard.writeText(wallet.account);
      setCopyMessage("Wallet address copied.");
    } catch (error) {
      const descriptor = error && typeof error === "object"
        ? Object.getOwnPropertyDescriptor(error, "message")
        : null;
      const message = descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
        ? descriptor.value
        : undefined;
      setCopyMessage(typeof message === "string" && message.trim() ? message : "Unable to copy wallet address.");
    }
  }

  return (
    <main style={{ width: "100%", maxWidth: "480px", padding: "24px 18px", boxSizing: "border-box" }}>
      <header style={{ textAlign: "center", marginBottom: "24px" }}>
        <h1 style={{ margin: "8px 0", fontSize: "28px" }}>Intent Wallet</h1>
        <p style={{ margin: 0, color: "#94a3b8", lineHeight: 1.5 }}>
          Connect your own wallet. Keys stay in your wallet; transactions require your approval.
        </p>
      </header>

      <section style={cardStyle} aria-labelledby="wallet-connection-heading">
        <h2 id="wallet-connection-heading" style={{ marginTop: 0 }}>EVM wallet</h2>
        {wallet.isConnected ? (
          <>
            <p role="status" style={{ color: "#86efac" }}>Wallet connected</p>
            <p style={{ marginBottom: "6px", color: "#94a3b8", fontSize: "13px" }}>Account</p>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <code aria-label="Connected wallet address">{shortenAddress(wallet.account)}</code>
              <button type="button" onClick={copyAddress}>Copy address</button>
            </div>
            {copyMessage && <p role="status">{copyMessage}</p>}
          </>
        ) : (
          <>
            <p style={{ color: "#cbd5e1" }}>
              {wallet.hasProvider ? "Wallet detected. Select a supported network to continue." : "No injected EVM wallet detected in this browser."}
            </p>
            <button type="button" onClick={wallet.connect} disabled={wallet.isConnecting}>
              {wallet.isConnecting ? "Connecting…" : "Connect EVM wallet"}
            </button>
          </>
        )}

        {wallet.hasProvider && (
          <label style={{ display: "block", marginTop: "16px" }}>
            Network
            <select
              aria-label="EVM network"
              value={currentChain ? String(currentChain.chainId) : ""}
              onChange={(event) => wallet.switchNetwork(Number(event.target.value))}
              disabled={wallet.isSwitchingNetwork || wallet.isConnecting}
              style={fieldStyle}
            >
              <option value="" disabled>Select supported network</option>
              {wallet.supportedChains.map((item) => (
                <option key={item.chainId} value={item.chainId}>{item.name}</option>
              ))}
            </select>
          </label>
        )}
        {wallet.error && <p role="alert" style={{ color: "#fca5a5" }}>{wallet.error}</p>}
        {wallet.isConnected && (
          <button type="button" onClick={wallet.disconnect} style={{ marginTop: "4px" }}>
            Disconnect this app
          </button>
        )}
      </section>

      {wallet.isConnected && (
        <>
          <section style={cardStyle} aria-labelledby="native-balance-heading">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
              <h2 id="native-balance-heading" style={{ margin: 0 }}>On-chain balance</h2>
              <button type="button" onClick={wallet.refreshBalance} disabled={wallet.isRefreshingBalance}>
                {wallet.isRefreshingBalance ? "Refreshing…" : "Refresh"}
              </button>
            </div>
            {wallet.balance ? (
              <p aria-label="Native balance" style={{ fontSize: "28px", fontWeight: 700, margin: "16px 0 4px" }}>
                {wallet.balance.balance} {currentChain.nativeCurrency.symbol}
              </p>
            ) : (
              <p style={{ color: "#94a3b8" }}>{wallet.isRefreshingBalance ? "Reading balance from the connected network…" : "Balance unavailable."}</p>
            )}
            {wallet.balanceError && <p role="alert" style={{ color: "#fca5a5" }}>{wallet.balanceError}</p>}
            <p style={{ color: "#94a3b8", fontSize: "12px", marginBottom: 0 }}>
              Source: connected wallet provider · {currentChain.name}
            </p>
          </section>

          <section style={cardStyle} aria-labelledby="send-native-heading">
            <h2 id="send-native-heading" style={{ marginTop: 0 }}>Send {currentChain.nativeCurrency.symbol}</h2>
            <form onSubmit={handleSend}>
              <label>
                Recipient address
                <input
                  aria-label="Recipient address"
                  autoComplete="off"
                  inputMode="text"
                  value={recipient}
                  onChange={(event) => setRecipient(event.target.value)}
                  placeholder="0x…"
                  maxLength={42}
                  required
                  disabled={wallet.isSubmitting}
                  style={fieldStyle}
                />
              </label>
              <label>
                Amount ({currentChain.nativeCurrency.symbol})
                <input
                  aria-label="Native amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0.00"
                  maxLength={128}
                  required
                  disabled={wallet.isSubmitting}
                  style={fieldStyle}
                />
              </label>
              <p style={{ color: "#94a3b8", fontSize: "12px", lineHeight: 1.5 }}>
                Your wallet will show the transaction details and network fee. Nothing is sent until you approve it in your wallet.
              </p>
              {formError && <p role="alert" style={{ color: "#fca5a5" }}>{formError}</p>}
              <button type="submit" disabled={wallet.isSubmitting || wallet.isRefreshingBalance || !wallet.balance || Boolean(wallet.balanceError)}>
                {wallet.isSubmitting ? "Waiting for wallet…" : "Review and send"}
              </button>
            </form>
          </section>
        </>
      )}

      {wallet.transaction && (
        <section style={cardStyle} aria-labelledby="transaction-status-heading">
          <h2 id="transaction-status-heading" style={{ marginTop: 0 }}>Transaction status</h2>
          <p role="status">
            {wallet.transactionState === "confirmed" ? "Confirmed on chain" :
              wallet.transactionState === "failed" ? "Execution failed" :
                wallet.transactionState === "pending" ? "Pending confirmation" : "Submitted; confirmation not yet checked"}
          </p>
          <p style={{ overflowWrap: "anywhere", fontSize: "12px" }}>
            <strong>Transaction hash:</strong> {wallet.transaction.hash}
          </p>
          <a
            href={`${wallet.transaction.chain.explorerUrl}/tx/${wallet.transaction.hash}`}
            target="_blank"
            rel="noreferrer"
            style={{ color: "#93c5fd" }}
          >
            View on {wallet.transaction.chain.name} explorer
          </a>
          <div style={{ marginTop: "14px" }}>
            <button type="button" onClick={wallet.refreshTransactionStatus}>
              Check confirmation
            </button>
          </div>
          {wallet.transactionError && <p role="alert" style={{ color: "#fca5a5" }}>{wallet.transactionError}</p>}
        </section>
      )}

      <footer style={{ color: "#64748b", fontSize: "12px", lineHeight: 1.5, textAlign: "center", padding: "8px 0 20px" }}>
        Non-custodial wallet interface. This app never asks for your seed phrase or private key.
      </footer>
    </main>
  );
}
