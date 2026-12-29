import React, { useState } from "react";
import useSolanaWallet from "../hooks/useSolanaWallet";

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

function transactionExplorer(network, signature) {
  const cluster = network === "mainnet-beta" ? "" : `?cluster=${network}`;
  return `https://explorer.solana.com/tx/${signature}${cluster}`;
}

export default function SolanaWalletPanel() {
  const wallet = useSolanaWallet();
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [copyMessage, setCopyMessage] = useState("");

  async function handleSend(event) {
    event.preventDefault();
    const result = await wallet.send({ to: recipient.trim(), amount: amount.trim() });
    if (result) {
      setRecipient("");
      setAmount("");
    }
  }

  async function copyAddress() {
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        throw new Error("Clipboard access is unavailable in this browser.");
      }
      await navigator.clipboard.writeText(wallet.account);
      setCopyMessage("Solana address copied.");
    } catch (error) {
      const descriptor = error && typeof error === "object"
        ? Object.getOwnPropertyDescriptor(error, "message")
        : null;
      const message = descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
        ? descriptor.value
        : undefined;
      setCopyMessage(typeof message === "string" && message.trim()
        ? message
        : "Unable to copy Solana address.");
    }
  }

  return (
    <main style={{ width: "100%", maxWidth: "480px", padding: "24px 18px", boxSizing: "border-box" }}>
      <header style={{ textAlign: "center", marginBottom: "24px" }}>
        <h1 style={{ margin: "8px 0", fontSize: "28px" }}>Solana wallet</h1>
        <p style={{ margin: 0, color: "#94a3b8", lineHeight: 1.5 }}>
          Connect your Solana wallet. Transactions are signed by your wallet and submitted to the selected RPC network.
        </p>
      </header>

      <section style={cardStyle} aria-labelledby="solana-connection-heading">
        <h2 id="solana-connection-heading" style={{ marginTop: 0 }}>Solana connection</h2>
        {wallet.isConnected ? (
          <>
            <p role="status" style={{ color: "#86efac" }}>Solana wallet connected · {wallet.network}</p>
            <p style={{ marginBottom: "6px", color: "#94a3b8", fontSize: "13px" }}>Address</p>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <code aria-label="Connected Solana address">{shortenAddress(wallet.account)}</code>
              <button type="button" onClick={copyAddress}>Copy address</button>
            </div>
            {copyMessage && <p role="status">{copyMessage}</p>}
          </>
        ) : (
          <>
            <p style={{ color: "#cbd5e1" }}>
              {wallet.hasProvider ? "Solana wallet detected. Approve the connection to continue." : "No compatible Solana wallet was detected in this browser."}
            </p>
            <button type="button" onClick={wallet.connect} disabled={wallet.isConnecting}>
              {wallet.isConnecting ? "Connecting…" : "Connect Solana wallet"}
            </button>
          </>
        )}
        {wallet.error && <p role="alert" style={{ color: "#fca5a5" }}>{wallet.error}</p>}
        {wallet.isConnected && (
          <button type="button" onClick={wallet.disconnect} style={{ marginTop: "12px" }}>
            Disconnect this app
          </button>
        )}
      </section>

      {wallet.isConnected && (
        <>
          <section style={cardStyle} aria-labelledby="solana-balance-heading">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
              <h2 id="solana-balance-heading" style={{ margin: 0 }}>On-chain balance</h2>
              <button type="button" onClick={wallet.refreshBalance} disabled={wallet.isRefreshing}>
                {wallet.isRefreshing ? "Refreshing…" : "Refresh"}
              </button>
            </div>
            {wallet.balance ? (
              <p aria-label="SOL balance" style={{ fontSize: "28px", fontWeight: 700, margin: "16px 0 4px" }}>
                {wallet.balance.sol} SOL
              </p>
            ) : (
              <p style={{ color: "#94a3b8" }}>{wallet.isRefreshing ? "Reading balance from Solana RPC…" : "Balance unavailable."}</p>
            )}
            {wallet.balanceError && <p role="alert" style={{ color: "#fca5a5" }}>{wallet.balanceError}</p>}
            <p style={{ color: "#94a3b8", fontSize: "12px", marginBottom: 0 }}>
              RPC commitment: confirmed · {wallet.network}
            </p>
          </section>

          <section style={cardStyle} aria-labelledby="solana-send-heading">
            <h2 id="solana-send-heading" style={{ marginTop: 0 }}>Send SOL</h2>
            <form onSubmit={handleSend}>
              <label>
                Recipient Solana address
                <input
                  aria-label="Solana recipient address"
                  autoComplete="off"
                  value={recipient}
                  onChange={(event) => setRecipient(event.target.value)}
                  placeholder="Base58 public key"
                  maxLength={44}
                  required
                  disabled={wallet.isSubmitting}
                  style={fieldStyle}
                />
              </label>
              <label>
                Amount (SOL)
                <input
                  aria-label="SOL amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0.000000000"
                  maxLength={32}
                  required
                  disabled={wallet.isSubmitting}
                  style={fieldStyle}
                />
              </label>
              <p style={{ color: "#94a3b8", fontSize: "12px", lineHeight: 1.5 }}>
                Your wallet will review and sign the transaction. The app does not store keys or claim confirmation until the RPC reports it.
              </p>
              <button type="submit" disabled={!wallet.isRpcReady || wallet.isSubmitting || wallet.isRefreshing || !wallet.balance || Boolean(wallet.balanceError) || (Boolean(wallet.transaction) && wallet.transactionState !== "confirmed" && wallet.transactionState !== "failed")}>
                {wallet.isSubmitting ? "Waiting for wallet…" : "Review and send SOL"}
              </button>
            </form>
          </section>
        </>
      )}

      {wallet.transaction && (
        <section style={cardStyle} aria-labelledby="solana-transaction-heading">
          <h2 id="solana-transaction-heading" style={{ marginTop: 0 }}>Transaction status</h2>
          <p role="status">
            {wallet.transactionState === "confirmed" ? "Confirmed on Solana" :
              wallet.transactionState === "failed" ? "Transaction failed" :
                wallet.transactionState === "pending" ? "Pending confirmation" : "Submitted; confirmation not yet checked"}
          </p>
          <p style={{ overflowWrap: "anywhere", fontSize: "12px" }}>
            <strong>Signature:</strong> {wallet.transaction.signature}
          </p>
          {wallet.transaction.from && (
            <p style={{ fontSize: "12px" }}>
              <strong>From:</strong> {shortenAddress(wallet.transaction.from)}
            </p>
          )}
          <p style={{ fontSize: "12px" }}>
            <strong>Submitted on:</strong> {wallet.transaction.network}
          </p>
          <a href={transactionExplorer(wallet.transaction.network, wallet.transaction.signature)} target="_blank" rel="noreferrer" style={{ color: "#93c5fd" }}>
            View on Solana explorer
          </a>
          <div style={{ marginTop: "14px" }}>
            <button type="button" onClick={wallet.refreshTransactionStatus}>Check confirmation</button>
          </div>
          {wallet.transactionError && <p role="alert" style={{ color: "#fca5a5" }}>{wallet.transactionError}</p>}
        </section>
      )}

      <footer style={{ color: "#64748b", fontSize: "12px", lineHeight: 1.5, textAlign: "center", padding: "8px 0 20px" }}>
        Non-custodial Solana wallet interface. Never share your seed phrase or private key.
      </footer>
    </main>
  );
}
