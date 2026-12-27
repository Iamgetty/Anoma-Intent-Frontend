import React, { useRef, useState } from "react";
import useWalletData from "./hooks/useWalletData";
import WalletHeader from "./components/WalletHeader";
import WalletNavigation from "./components/WalletNavigation";
import BalancePanel from "./components/BalancePanel";
import TransferForm from "./components/TransferForm";
import IntentForm from "./components/IntentForm";
import ActivityHistory from "./components/ActivityHistory";
import {
  requestFaucet as requestFaucetApi,
  sendTransaction,
  submitIntent,
} from "./api/client";
import { validateSwapIntentInput, validateTransferInput, validateSufficientBalance } from "./domain/transaction";
import { formatApiError } from "./domain/apiErrorMessage";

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
  const accountGenerationRef = useRef(0);
  const activeUserRef = useRef("alice");
  const [copyPending, setCopyPending] = useState(false);
  const [copyError, setCopyError] = useState("");
  const [copySuccess, setCopySuccess] = useState("");
  const copyLock = useRef(false);
  const [faucetPending, setFaucetPending] = useState(false);
  const [balanceMutationPending, setBalanceMutationPending] = useState(false);
  const balanceMutationLocksRef = useRef(new Set());
  const [faucetError, setFaucetError] = useState("");
  const [faucetSuccess, setFaucetSuccess] = useState("");
  const faucetLocksRef = useRef(new Set());
  const { balance, prices, txs, intents, setBalance, setTxs, setIntents, balanceError, transactionsError, intentsError, pricesError, pricesFetchedAt, refreshBalance, refreshActivity, refreshPrices } = useWalletData(user);

  // Send form
  const [amount, setAmount] = useState("");
  const [token, setToken] = useState("ETH");
  const [to, setTo] = useState("bob");
  const [transferPending, setTransferPending] = useState(false);
  const [transferError, setTransferError] = useState("");
  const [transferSuccess, setTransferSuccess] = useState("");
  const transferLocksRef = useRef(new Set());

  // Intent form
  const [intentAmount, setIntentAmount] = useState("");
  const [fromAsset, setFromAsset] = useState("ETH");
  const [toAsset, setToAsset] = useState("XAN");
  const [intentPending, setIntentPending] = useState(false);
  const [intentError, setIntentError] = useState("");
  const [intentSuccess, setIntentSuccess] = useState("");
  const intentLocksRef = useRef(new Set());

  function changeUser(nextUser) {
    if (nextUser === user) return;
    accountGenerationRef.current += 1;
    copyLock.current = false;
    activeUserRef.current = nextUser;
    setCopyPending(false);
    setCopyError("");
    setCopySuccess("");
    setFaucetPending(faucetLocksRef.current.has(nextUser));
    setBalanceMutationPending(balanceMutationLocksRef.current.has(nextUser));
    setFaucetError("");
    setFaucetSuccess("");
    setTransferPending(transferLocksRef.current.has(nextUser));
    setTransferError("");
    setTransferSuccess("");
    setIntentPending(intentLocksRef.current.has(nextUser));
    setIntentError("");
    setIntentSuccess("");
    // Drafts belong to the account that created them; never carry them across accounts.
    setAmount("");
    setToken("ETH");
    setTo("");
    setIntentAmount("");
    setFromAsset("ETH");
    setToAsset("XAN");
    setUser(nextUser);
  }

  // Faucet
  async function requestFaucet() {
    const requestUser = user;
    if (faucetLocksRef.current.has(requestUser) || balanceMutationLocksRef.current.has(requestUser)) return;
    faucetLocksRef.current.add(requestUser);
    balanceMutationLocksRef.current.add(requestUser);
    setBalanceMutationPending(true);
    setFaucetPending(true);
    setFaucetError("");
    setFaucetSuccess("");
    try {
      const data = await requestFaucetApi(requestUser);
      if (activeUserRef.current !== requestUser) return;
      setBalance(data);
      setFaucetSuccess("Demo funds updated.");
    } catch (error) {
      if (activeUserRef.current === requestUser) {
        setFaucetError(formatApiError(error, "Unable to request demo funds."));
      }
    } finally {
      faucetLocksRef.current.delete(requestUser);
      balanceMutationLocksRef.current.delete(requestUser);
      if (activeUserRef.current === requestUser) {
        setFaucetPending(false);
        setBalanceMutationPending(false);
      }
    }
  }

  // Send tx
  async function sendTx(e) {
    e.preventDefault();
    const requestUser = user;
    if (transferLocksRef.current.has(requestUser) || balanceMutationLocksRef.current.has(requestUser)) return;
    transferLocksRef.current.add(requestUser);
    balanceMutationLocksRef.current.add(requestUser);
    setBalanceMutationPending(true);
    setTransferPending(true);
    setTransferError("");
    setTransferSuccess("");
    try {
      const payload = validateTransferInput({ from: requestUser, to, token, amount });
      validateSufficientBalance(payload, balance, balanceError);
      const data = await sendTransaction(payload);
      if (activeUserRef.current !== requestUser) return;
      setBalance({ user: requestUser, balances: data.senderBalance.balances });
      setTxs((prev) => [...prev, data.tx]);
      setAmount("");
      setTransferSuccess("Demo transfer recorded. No on-chain transaction was submitted.");
    } catch (error) {
      if (activeUserRef.current === requestUser) {
        setTransferError(formatApiError(error, "Transaction failed."));
      }
    } finally {
      transferLocksRef.current.delete(requestUser);
      balanceMutationLocksRef.current.delete(requestUser);
      if (activeUserRef.current === requestUser) {
        setTransferPending(false);
        setBalanceMutationPending(false);
      }
    }
  }

  // Create intent
  async function createIntent(e) {
    e.preventDefault();
    const requestUser = user;
    if (intentLocksRef.current.has(requestUser) || balanceMutationLocksRef.current.has(requestUser)) return;
    intentLocksRef.current.add(requestUser);
    setIntentPending(true);
    setIntentError("");
    setIntentSuccess("");
    try {
      const payload = validateSwapIntentInput({
        maker: requestUser,
        amount: intentAmount,
        from_asset: fromAsset,
        to_asset: toAsset,
      });
      validateSufficientBalance({ token: payload.from_asset, amount: payload.amount }, balance, balanceError);
      const data = await submitIntent(payload);
      if (activeUserRef.current !== requestUser) return;
      setIntents((prev) => [...prev, data.intent]);
      setIntentAmount("");
      const returnedStatus = typeof data.intent.status === "string" && data.intent.status.trim()
        ? data.intent.status.trim()
        : "not reported";
      setIntentSuccess(`Intent recorded. Backend status: ${returnedStatus}. No solver quote or swap execution was produced.`);
    } catch (error) {
      if (activeUserRef.current === requestUser) {
        setIntentError(formatApiError(error, "Creating intent failed."));
      }
    } finally {
      intentLocksRef.current.delete(requestUser);
      if (activeUserRef.current === requestUser) setIntentPending(false);
    }
  }

  // Copy user
  async function copyAddress() {
    const requestGeneration = accountGenerationRef.current;
    const requestUser = user;
    if (copyLock.current) return;
    copyLock.current = true;
    setCopyPending(true);
    setCopyError("");
    setCopySuccess("");
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
        throw new Error("Clipboard access is unavailable in this browser.");
      }
      await navigator.clipboard.writeText(requestUser);
      if (requestGeneration === accountGenerationRef.current) setCopySuccess("Account ID copied.");
    } catch (error) {
      if (requestGeneration === accountGenerationRef.current) {
        setCopyError(error && typeof error.message === "string" && error.message ? error.message : "Unable to copy account ID.");
      }
    } finally {
      if (requestGeneration === accountGenerationRef.current) {
        copyLock.current = false;
        setCopyPending(false);
      }
    }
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
      <WalletHeader user={user} onUserChange={changeUser} onCopy={copyAddress} copyPending={copyPending} copyError={copyError} copySuccess={copySuccess} />
      <WalletNavigation activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Main */}
      <main style={{ padding: "20px", width: "100%", maxWidth: "420px" }}>
        <div id="wallet-panel-home" role="tabpanel" aria-labelledby="wallet-tab-home" hidden={activeTab !== "home"} tabIndex={0}>
          <BalancePanel
            accountId={user}
            balance={balance}
            prices={prices}
            pricesError={pricesError}
            pricesFetchedAt={pricesFetchedAt}
            tokenLogos={tokenLogos}
            onRequestDemoFunds={requestFaucet}
            error={balanceError}
            onRetry={refreshBalance}
            onRetryPrices={refreshPrices}
            faucetPending={faucetPending}
            balanceMutationPending={balanceMutationPending}
            faucetError={faucetError}
            faucetSuccess={faucetSuccess}
          />
          </div>

        <div id="wallet-panel-send" role="tabpanel" aria-labelledby="wallet-tab-send" hidden={activeTab !== "send"} tabIndex={0}>
          <TransferForm
            recipient={to}
            onRecipientChange={setTo}
            token={token}
            onTokenChange={setToken}
            amount={amount}
            onAmountChange={setAmount}
            availableBalance={balance && balance.balances ? balance.balances[token] : null}
            balanceError={balanceError}
            onRetryBalance={refreshBalance}
            balanceAsset={token}
            prices={prices}
            tokenSymbols={Object.keys(tokenLogos)}
            onSubmit={sendTx}
            pending={transferPending}
            balanceMutationPending={balanceMutationPending}
            error={transferError}
            successMessage={transferSuccess}
          />
          </div>

        <div id="wallet-panel-create-intent" role="tabpanel" aria-labelledby="wallet-tab-create-intent" hidden={activeTab !== "create-intent"} tabIndex={0}>
          <IntentForm
            amount={intentAmount}
            onAmountChange={setIntentAmount}
            availableBalance={balance && balance.balances ? balance.balances[fromAsset] : null}
            balanceError={balanceError}
            onRetryBalance={refreshBalance}
            prices={prices}
            fromAsset={fromAsset}
            onFromAssetChange={setFromAsset}
            toAsset={toAsset}
            onToAssetChange={setToAsset}
            tokenSymbols={Object.keys(tokenLogos)}
            onSubmit={createIntent}
            pending={intentPending}
            balanceMutationPending={balanceMutationPending}
            error={intentError}
            successMessage={intentSuccess}
          />
          </div>

        <div id="wallet-panel-history" role="tabpanel" aria-labelledby="wallet-tab-history" hidden={activeTab !== "history"} tabIndex={0}>
          <ActivityHistory transactions={txs} intents={intents} transactionsError={transactionsError} intentsError={intentsError} onRetry={refreshActivity} accountId={user} />
        </div>
      </main>
    </div>
  );
}

export default App;
