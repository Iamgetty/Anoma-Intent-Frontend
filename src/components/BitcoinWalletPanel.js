import React, { useEffect, useRef, useState } from "react";
import { getBitcoinTransactionStatus } from "../wallet/bitcoin/confirmation";
import useBitcoinWallet from "../hooks/useBitcoinWallet";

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
  return address ? `${address.slice(0, 8)}…${address.slice(-6)}` : "";
}

function explorerUrl(network, txid) {
  if (network === "mainnet") return `https://mempool.space/tx/${txid}`;
  if (network === "testnet") return `https://mempool.space/testnet/tx/${txid}`;
  return null;
}

export default function BitcoinWalletPanel() {
  const wallet = useBitcoinWallet();
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [isCheckingConfirmation, setIsCheckingConfirmation] = useState(false);
  const [confirmationError, setConfirmationError] = useState("");
  const confirmationRequestRef = useRef(0);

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
      setCopyMessage("Bitcoin address copied.");
    } catch (error) {
      const descriptor = error && typeof error === "object"
        ? Object.getOwnPropertyDescriptor(error, "message")
        : null;
      const message = descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
        ? descriptor.value
        : undefined;
      setCopyMessage(typeof message === "string" && message.trim() ? message : "Unable to copy Bitcoin address.");
    }
  }

  const txExplorer = wallet.transaction && explorerUrl(wallet.transaction.network, wallet.transaction.txid);
  const transactionId = wallet.transaction ? wallet.transaction.txid : "";

  useEffect(() => {
    confirmationRequestRef.current += 1;
    setConfirmation(null);
    setConfirmationError("");
    setIsCheckingConfirmation(false);
    return () => {
      confirmationRequestRef.current += 1;
    };
  }, [transactionId]);

  async function checkConfirmation() {
    if (!wallet.transaction) return;
    const requestId = ++confirmationRequestRef.current;
    const { txid, network } = wallet.transaction;
    setIsCheckingConfirmation(true);
    setConfirmationError("");
    try {
      const status = await getBitcoinTransactionStatus(txid, network);
      if (requestId === confirmationRequestRef.current) setConfirmation(status);
    } catch (error) {
      if (requestId === confirmationRequestRef.current) {
        setConfirmationError(error && typeof error.message === "string"
          ? error.message
          : "Unable to check Bitcoin confirmation.");
      }
    } finally {
      if (requestId === confirmationRequestRef.current) setIsCheckingConfirmation(false);
    }
  }

  return (
    <main style={{ width: "100%", maxWidth: "480px", padding: "24px 18px", boxSizing: "border-box" }}>
      <header style={{ textAlign: "center", marginBottom: "24px" }}>
        <h1 style={{ margin: "8px 0", fontSize: "28px" }}>Bitcoin wallet</h1>
        <p style={{ margin: 0, color: "#94a3b8", lineHeight: 1.5 }}>
          Connect a Bitcoin wallet. Your wallet keeps the keys and approves each payment.
        </p>
      </header>

      <section style={cardStyle} aria-labelledby="bitcoin-connection-heading">
        <h2 id="bitcoin-connection-heading" style={{ marginTop: 0 }}>Bitcoin connection</h2>
        {wallet.isConnected ? (
          <>
            <p role="status" style={{ color: "#86efac" }}>Bitcoin wallet connected · {wallet.network}</p>
            <p style={{ marginBottom: "6px", color: "#94a3b8", fontSize: "13px" }}>Address</p>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <code aria-label="Connected Bitcoin address">{shortenAddress(wallet.account)}</code>
              <button type="button" onClick={copyAddress}>Copy address</button>
            </div>
            {copyMessage && <p role="status">{copyMessage}</p>}
          </>
        ) : (
          <>
            <p style={{ color: "#cbd5e1" }}>
              {wallet.hasProvider ? "Bitcoin wallet detected. Approve the connection to continue." : "No Unisat-compatible Bitcoin wallet was detected in this browser."}
            </p>
            <button type="button" onClick={wallet.connect} disabled={wallet.isConnecting}>
              {wallet.isConnecting ? "Connecting…" : "Connect Bitcoin wallet"}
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
          <section style={cardStyle} aria-labelledby="bitcoin-balance-heading">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
              <h2 id="bitcoin-balance-heading" style={{ margin: 0 }}>On-chain balance</h2>
              <button type="button" onClick={wallet.refreshBalance} disabled={wallet.isRefreshing}>
                {wallet.isRefreshing ? "Refreshing…" : "Refresh"}
              </button>
            </div>
            {wallet.balance ? (
              <>
                <p aria-label="Bitcoin balance" style={{ fontSize: "28px", fontWeight: 700, margin: "16px 0 4px" }}>
                  {wallet.balance.btc} BTC
                </p>
                <p style={{ color: "#94a3b8", fontSize: "12px", margin: 0 }}>
                  Confirmed: {wallet.balance.confirmedSatoshis} sats · Unconfirmed: {wallet.balance.unconfirmedSatoshis} sats
                </p>
              </>
            ) : (
              <p style={{ color: "#94a3b8" }}>{wallet.isRefreshing ? "Reading balance from your connected wallet…" : "Balance unavailable."}</p>
            )}
            {wallet.balanceError && <p role="alert" style={{ color: "#fca5a5" }}>{wallet.balanceError}</p>}
          </section>

          <section style={cardStyle} aria-labelledby="bitcoin-send-heading">
            <h2 id="bitcoin-send-heading" style={{ marginTop: 0 }}>Send BTC</h2>
            <form onSubmit={handleSend}>
              <label>
                Recipient Bitcoin address
                <input
                  aria-label="Bitcoin recipient address"
                  autoComplete="off"
                  value={recipient}
                  onChange={(event) => setRecipient(event.target.value)}
                  placeholder="bc1…"
                  maxLength={90}
                  required
                  disabled={wallet.isSubmitting}
                  style={fieldStyle}
                />
              </label>
              <label>
                Amount (BTC)
                <input
                  aria-label="Bitcoin amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0.00000000"
                  maxLength={32}
                  required
                  disabled={wallet.isSubmitting}
                  style={fieldStyle}
                />
              </label>
              <p style={{ color: "#94a3b8", fontSize: "12px", lineHeight: 1.5 }}>
                Your wallet will calculate the network fee and request your approval. This app does not mark a payment confirmed from the returned transaction ID alone.
              </p>
              <button type="submit" disabled={wallet.isSubmitting || wallet.isRefreshing || !wallet.balance || Boolean(wallet.balanceError)}>
                {wallet.isSubmitting ? "Waiting for wallet…" : "Review and send BTC"}
              </button>
            </form>
          </section>
        </>
      )}

      {wallet.transaction && (
        <section style={cardStyle} aria-labelledby="bitcoin-transaction-heading">
          <h2 id="bitcoin-transaction-heading" style={{ marginTop: 0 }}>Payment status</h2>
          <p role="status">
            {confirmation && confirmation.state === "confirmed"
              ? `Confirmed on Bitcoin network${confirmation.blockHeight ? ` · block ${confirmation.blockHeight}` : ""}`
              : confirmation && confirmation.state === "pending"
                ? "Not confirmed yet (or not yet indexed by the explorer)."
                : "Wallet returned a transaction ID. Confirmation has not been checked."}
          </p>
          <p style={{ overflowWrap: "anywhere", fontSize: "12px" }}>
            <strong>Transaction ID:</strong> {wallet.transaction.txid}
          </p>
          <button type="button" onClick={checkConfirmation} disabled={isCheckingConfirmation}>
            {isCheckingConfirmation ? "Checking…" : "Check confirmation"}
          </button>
          {confirmationError && <p role="alert" style={{ color: "#fca5a5" }}>{confirmationError}</p>}
          {txExplorer ? (
            <a href={txExplorer} target="_blank" rel="noreferrer" style={{ color: "#93c5fd" }}>
              View on Bitcoin explorer
            </a>
          ) : (
            <p style={{ color: "#94a3b8" }}>Explorer link is unavailable for {wallet.transaction.network}.</p>
          )}
        </section>
      )}

      <footer style={{ color: "#64748b", fontSize: "12px", lineHeight: 1.5, textAlign: "center", padding: "8px 0 20px" }}>
        Non-custodial Bitcoin wallet interface. Never share your seed phrase or private key.
      </footer>
    </main>
  );
}
