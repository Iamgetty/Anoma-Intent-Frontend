import React, { useRef, useState } from "react";
import useWalletData from "./hooks/useWalletData";
import WalletHeader from "./components/WalletHeader";
import WalletNavigation from "./components/WalletNavigation";
import BalancePanel from "./components/BalancePanel";
import TransferForm from "./components/TransferForm";
import IntentForm from "./components/IntentForm";
import ActivityHistory from "./components/ActivityHistory";
import { getAssetPrice } from "./domain/assets";
import {
  requestFaucet as requestFaucetApi,
  sendTransaction,
  submitIntent,
} from "./api/client";
import { validateSwapIntentInput, validateTransferInput, validateSufficientBalance } from "./domain/transaction";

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
  const [copyPending, setCopyPending] = useState(false);
  const [copyError, setCopyError] = useState("");
  const [copySuccess, setCopySuccess] = useState("");
  const copyLock = useRef(false);
  const [faucetPending, setFaucetPending] = useState(false);
  const [faucetError, setFaucetError] = useState("");
  const [faucetSuccess, setFaucetSuccess] = useState("");
  const faucetLock = useRef(false);
  const { balance, prices, txs, intents, setBalance, setTxs, setIntents, balanceError, transactionsError, intentsError, pricesError, refresh } = useWalletData(user);

  // Send form
  const [amount, setAmount] = useState("");
  const [token, setToken] = useState("ETH");
  const [to, setTo] = useState("bob");
  const [transferPending, setTransferPending] = useState(false);
  const [transferError, setTransferError] = useState("");
  const [transferSuccess, setTransferSuccess] = useState("");
  const transferLock = useRef(false);

  // Intent form
  const [intentAmount, setIntentAmount] = useState("");
  const [fromAsset, setFromAsset] = useState("ETH");
  const [toAsset, setToAsset] = useState("XAN");
  const [intentPending, setIntentPending] = useState(false);
  const [intentError, setIntentError] = useState("");
  const [intentSuccess, setIntentSuccess] = useState("");
  const intentLock = useRef(false);

  // Faucet
  async function requestFaucet() {
    if (faucetLock.current) return;
    faucetLock.current = true;
    setFaucetPending(true);
    setFaucetError("");
    setFaucetSuccess("");
    try {
      const data = await requestFaucetApi(user);
      setBalance(data);
      setFaucetSuccess("Demo funds updated.");
    } catch (error) {
      setFaucetError(error.message || "Unable to request demo funds.");
    } finally {
      faucetLock.current = false;
      setFaucetPending(false);
    }
  }

  // Send tx
  async function sendTx(e) {
    e.preventDefault();
    if (transferLock.current) return;
    transferLock.current = true;
    setTransferPending(true);
    setTransferError("");
    setTransferSuccess("");
    try {
      const payload = validateTransferInput({ from: user, to, token, amount });
      validateSufficientBalance(payload, balance);
      const data = await sendTransaction(payload);
      setBalance({ user, balances: data.senderBalance.balances });
      setTxs((prev) => [...prev, data.tx]);
      setAmount("");
      setTransferSuccess("Transfer submitted successfully.");
    } catch (error) {
      setTransferError(error.message || "Transaction failed.");
    } finally {
      transferLock.current = false;
      setTransferPending(false);
    }
  }

  // Create intent
  async function createIntent(e) {
    e.preventDefault();
    if (intentLock.current) return;
    intentLock.current = true;
    setIntentPending(true);
    setIntentError("");
    setIntentSuccess("");
    try {
      const payload = validateSwapIntentInput({
        maker: user,
        amount: intentAmount,
        from_asset: fromAsset,
        to_asset: toAsset,
      });
      validateSufficientBalance({ token: payload.from_asset, amount: payload.amount }, balance);
      const data = await submitIntent(payload);
      setIntents((prev) => [...prev, data.intent]);
      setIntentAmount("");
      setIntentSuccess("Intent recorded as pending. No solver quote or swap execution was produced.");
    } catch (error) {
      setIntentError(error.message || "Creating intent failed.");
    } finally {
      intentLock.current = false;
      setIntentPending(false);
    }
  }

  // Copy user
  async function copyAddress() {
    if (copyLock.current) return;
    copyLock.current = true;
    setCopyPending(true);
    setCopyError("");
    setCopySuccess("");
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        throw new Error("Clipboard access is unavailable in this browser.");
      }
      await navigator.clipboard.writeText(user);
      setCopySuccess("Account ID copied.");
    } catch (error) {
      setCopyError(error.message || "Unable to copy account ID.");
    } finally {
      copyLock.current = false;
      setCopyPending(false);
    }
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
      <WalletHeader user={user} onUserChange={setUser} onCopy={copyAddress} copyPending={copyPending} copyError={copyError} copySuccess={copySuccess} />
      <WalletNavigation activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Main */}
      <main style={{ padding: "20px", width: "100%", maxWidth: "420px" }}>
        {activeTab === "home" && (
          <BalancePanel
            balance={balance}
            prices={prices}
            pricesError={pricesError}
            getPriceUSD={getPriceUSD}
            tokenLogos={tokenLogos}
            onRequestDemoFunds={requestFaucet}
            error={balanceError}
            onRetry={refresh}
            faucetPending={faucetPending}
            faucetError={faucetError}
            faucetSuccess={faucetSuccess}
          />
        )}

        {activeTab === "send" && (
          <TransferForm
            recipient={to}
            onRecipientChange={setTo}
            token={token}
            onTokenChange={setToken}
            amount={amount}
            onAmountChange={setAmount}
            tokenSymbols={Object.keys(tokenLogos)}
            onSubmit={sendTx}
            pending={transferPending}
            error={transferError}
            successMessage={transferSuccess}
          />
        )}

        {activeTab === "create-intent" && (
          <IntentForm
            amount={intentAmount}
            onAmountChange={setIntentAmount}
            fromAsset={fromAsset}
            onFromAssetChange={setFromAsset}
            toAsset={toAsset}
            onToAssetChange={setToAsset}
            tokenSymbols={Object.keys(tokenLogos)}
            onSubmit={createIntent}
            pending={intentPending}
            error={intentError}
            successMessage={intentSuccess}
          />
        )}

        {activeTab === "history" && (
          <ActivityHistory transactions={txs} intents={intents} transactionsError={transactionsError} intentsError={intentsError} onRetry={refresh} />
        )}
      </main>
    </div>
  );
}

export default App;
