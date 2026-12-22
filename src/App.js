import React, { useCallback, useEffect, useState } from "react";
import { getAssetPrice } from "./domain/assets";
import {
  getBalance,
  getIntents,
  getPrices,
  getTransactions,
  requestFaucet as requestFaucetApi,
  sendTransaction,
  submitIntent,
} from "./api/client";
import { validateSwapIntentInput, validateTransferInput } from "./domain/transaction";

// Token logos
const tokenLogos = {
  ETH: "https://cdn.pixabay.com/photo/2021/05/24/09/15/ethereum-logo-6278329_1280.png",
  BTC: "https://static.vecteezy.com/system/resources/previews/019/767/953/non_2x/bitcoin-logo-bitcoin-icon-transparent-free-png.png",
  BNB: "https://zengo.com/wp-content/uploads/BNB-Chain-1.png",
  SOL: "https://thumbs.dreamstime.com/b/solana-sol-token-symbol-cryptocurrency-logo-circle-coin-icon-isolated-white-background-vector-illustration-222245595.jpg",
  TRX: "https://zengo.com/wp-content/uploads/Tron.png",
  USDT: "https://images.seeklogo.com/logo-png/32/1/tether-usdt-logo-png_seeklogo-323175.png",
  USDC: "https://logotyp.us/file/usd-coin.svg",
  XAN: "https://static.chainbroker.io/mediafiles/projects/anoma/anoma.jpeg",
};

function App() {
  const [activeTab, setActiveTab] = useState("home");
  const [user, setUser] = useState("alice");
  const [balance, setBalance] = useState(null);
  const [prices, setPrices] = useState({});
  const [txs, setTxs] = useState([]);
  const [intents, setIntents] = useState([]);

  // Send form
  const [amount, setAmount] = useState("");
  const [token, setToken] = useState("ETH");
  const [to, setTo] = useState("bob");

  // Intent form
  const [intentAmount, setIntentAmount] = useState("");
  const [fromAsset, setFromAsset] = useState("ETH");
  const [toAsset, setToAsset] = useState("XAN");

  // Load account data with cancellation and stale-response protection.
  const loadData = useCallback((signal) => {
    getBalance(user, { signal })
      .then((data) => {
        if (!signal || !signal.aborted) setBalance(data);
      })
      .catch((error) => {
        if (!signal || !signal.aborted) setBalance(null);
      });

    getTransactions({ signal })
      .then((data) => {
        if (!signal || !signal.aborted) setTxs(data);
      })
      .catch((error) => {
        if (!signal || !signal.aborted) setTxs([]);
      });

    getIntents({ signal })
      .then((data) => {
        if (!signal || !signal.aborted) setIntents(data);
      })
      .catch((error) => {
        if (!signal || !signal.aborted) setIntents([]);
      });
  }, [user]);

  // Refresh market data independently from account data.
  const loadPrices = useCallback((signal) => {
    getPrices({ signal })
      .then((data) => {
        if (!signal || !signal.aborted) setPrices(data);
      })
      .catch((error) => {
        if (!signal || !signal.aborted) setPrices({});
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    loadPrices(controller.signal);
    const interval = setInterval(() => loadPrices(controller.signal), 15000);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [loadData, loadPrices]);

  // Faucet
  function requestFaucet() {
    requestFaucetApi(user)
      .then((data) => setBalance(data))
      .catch(() => alert("Faucet failed"));
  }

  // Send tx
  async function sendTx(e) {
    e.preventDefault();
    try {
      const payload = validateTransferInput({ from: user, to, token, amount });
      const data = await sendTransaction(payload);
      if (data.error) return alert(data.error);
      setBalance({ user, balances: data.senderBalance.balances });
      setTxs((prev) => [...prev, data.tx]);
      setAmount("");
    } catch (error) {
      alert(error.message || "Transaction failed");
    }
  }

  // Create intent
  async function createIntent(e) {
    e.preventDefault();
    try {
      const payload = validateSwapIntentInput({
        maker: user,
        amount: intentAmount,
        from_asset: fromAsset,
        to_asset: toAsset,
      });
      const data = await submitIntent(payload);
      if (data.error) return alert(data.error);
      setIntents((prev) => [...prev, data.intent]);
      setIntentAmount("");
    } catch (error) {
      alert(error.message || "Creating intent failed");
    }
  }

  // Copy user
  function copyAddress() {
    navigator.clipboard.writeText(user);
    alert(`Copied account ID: ${user}`);
  }

  // Resolve market quotes through the shared asset catalog.
  function getPriceUSD(sym) {
    return getAssetPrice(prices, sym);
  }

  return (
    <div
      style={{
        fontFamily: "Inter, sans-serif",
        backgroundColor: "#0f172a",
        color: "white",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      {/* Header */}
      <header style={{ textAlign: "center", padding: "20px" }}>
        <h1 style={{ margin: "10px 0" }}>Intent Wallet</h1>
        <p
          role="status"
          style={{
            margin: "8px 0 0",
            padding: "10px 12px",
            borderRadius: "8px",
            background: "#78350f",
            color: "#fef3c7",
            fontSize: "13px",
            lineHeight: 1.5,
          }}
        >
          DEMO MODE — balances, transfers and intents are simulated. No real assets are held.
        </p>
        <div
          style={{
            background: "#1e293b",
            padding: "10px 15px",
            borderRadius: "12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: "10px",
          }}
        >
          <select
            value={user}
            onChange={(e) => setUser(e.target.value)}
            style={{
              background: "transparent",
              color: "white",
              border: "none",
              fontSize: "16px",
            }}
          >
            <option value="alice">Alice</option>
            <option value="bob">Bob</option>
          </select>
          <button
            onClick={copyAddress}
            style={{
              marginLeft: "10px",
              background: "#3b82f6",
              border: "none",
              padding: "6px 12px",
              borderRadius: "8px",
              cursor: "pointer",
              color: "white",
              fontWeight: "bold",
            }}
          >
            Copy account ID
          </button>
        </div>
      </header>

      {/* Tabs */}
      <nav
        style={{
          display: "flex",
          justifyContent: "space-around",
          width: "100%",
          backgroundColor: "#1e293b",
          padding: "10px 0",
        }}
      >
        {["home", "send", "create-intent", "history"].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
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

      {/* Main */}
      <main style={{ padding: "20px", width: "100%", maxWidth: "420px" }}>
        {/* Home */}
        {activeTab === "home" && (
          <div>
            <h2 style={{ marginBottom: "15px" }}>Balances</h2>
            {balance ? (
              <div style={{ display: "grid", gap: "15px" }}>
                {Object.entries(balance.balances).map(([sym, val]) => {
                  const usd = getPriceUSD(sym);
                  return (
                    <div
                      key={sym}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        background: "#1e293b",
                        padding: "15px",
                        borderRadius: "15px",
                        justifyContent: "space-between",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center" }}>
                        <img
                          src={tokenLogos[sym]}
                          alt={sym}
                          style={{
                            width: "35px",
                            height: "35px",
                            borderRadius: "50%",
                            marginRight: "12px",
                          }}
                        />
                        <div>
                          <p style={{ margin: 0, fontWeight: "bold" }}>{sym}</p>
                          <p style={{ margin: 0, color: "#94a3b8" }}>{val}</p>
                        </div>
                      </div>
                      {usd && (
                        <p style={{ margin: 0, color: "#10b981" }}>
                          ${(val * usd).toFixed(2)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p>Loading...</p>
            )}
            <button
              onClick={requestFaucet}
              style={{
                marginTop: "20px",
                width: "100%",
                padding: "12px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: "#10b981",
                color: "white",
                fontWeight: "bold",
                cursor: "pointer",
              }}
            >
              Request demo funds
            </button>
          </div>
        )}

        {/* Send */}
        {activeTab === "send" && (
          <div style={{ backgroundColor: "#1e293b", padding: "20px", borderRadius: "15px" }}>
            <h2>Send Tokens</h2>
            <form onSubmit={sendTx}>
              <input
                type="text"
                placeholder="Recipient (bob)"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                style={{ width: "100%", padding: "10px", marginBottom: "10px", borderRadius: "8px", border: "none" }}
              />
              <select
                value={token}
                onChange={(e) => setToken(e.target.value)}
                style={{ width: "100%", padding: "10px", marginBottom: "10px", borderRadius: "8px", border: "none" }}
              >
                {Object.keys(tokenLogos).map((sym) => (
                  <option key={sym} value={sym}>{sym}</option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                style={{ width: "100%", padding: "10px", marginBottom: "10px", borderRadius: "8px", border: "none" }}
              />
              <button
                type="submit"
                style={{ width: "100%", padding: "12px", borderRadius: "10px", border: "none", backgroundColor: "#3b82f6", color: "white", fontWeight: "bold", cursor: "pointer" }}
              >
                Send
              </button>
            </form>
          </div>
        )}

        {/* Create Intent */}
        {activeTab === "create-intent" && (
          <div style={{ backgroundColor: "#1e293b", padding: "20px", borderRadius: "15px" }}>
            <h2>Create Intent</h2>
            <form onSubmit={createIntent}>
              <input
                type="number"
                placeholder="Amount"
                value={intentAmount}
                onChange={(e) => setIntentAmount(e.target.value)}
                style={{ width: "100%", padding: "10px", marginBottom: "10px", borderRadius: "8px", border: "none" }}
              />
              <select
                value={fromAsset}
                onChange={(e) => setFromAsset(e.target.value)}
                style={{ width: "100%", padding: "10px", marginBottom: "10px", borderRadius: "8px", border: "none" }}
              >
                {Object.keys(tokenLogos).map((sym) => (
                  <option key={sym} value={sym}>{sym}</option>
                ))}
              </select>
              <select
                value={toAsset}
                onChange={(e) => setToAsset(e.target.value)}
                style={{ width: "100%", padding: "10px", marginBottom: "10px", borderRadius: "8px", border: "none" }}
              >
                {Object.keys(tokenLogos).map((sym) => (
                  <option key={sym} value={sym}>{sym}</option>
                ))}
              </select>
              <button
                type="submit"
                style={{ width: "100%", padding: "12px", borderRadius: "10px", border: "none", backgroundColor: "#f59e0b", color: "white", fontWeight: "bold", cursor: "pointer" }}
              >
                Create Intent
              </button>
            </form>
          </div>
        )}

        {/* History */}
        {activeTab === "history" && (
          <div>
            <h2>Transactions & Intents</h2>
            <h3 style={{ marginTop: "15px" }}>Sent/Received</h3>
            {txs.length > 0 ? (
              <ul style={{ listStyle: "none", padding: 0 }}>
                {txs.map((tx, i) => (
                  <li key={i} style={{ backgroundColor: "#1e293b", padding: "12px", borderRadius: "10px", marginBottom: "10px", display: "flex", justifyContent: "space-between" }}>
                    <span>{tx.from} → {tx.to}</span>
                    <span>{tx.amount} {tx.token}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No transactions yet</p>
            )}
            <h3 style={{ marginTop: "20px" }}>Intents</h3>
            {intents.length > 0 ? (
              <ul style={{ listStyle: "none", padding: 0 }}>
                {intents.map((intent, i) => (
                  <li key={i} style={{ backgroundColor: "#1e293b", padding: "12px", borderRadius: "10px", marginBottom: "10px", borderLeft: "4px solid #f59e0b" }}>
                    {intent.maker} wants to swap {intent.amount} {intent.from_asset} → {intent.to_asset}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No intents yet</p>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
