/* global BigInt */
import { useCallback, useEffect, useRef, useState } from "react";
import { PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import {
  connectSolanaWallet,
  getSolanaSignatureStatus,
  normalizeSolanaAddress,
  readSolanaBalance,
  sendSolanaTransaction,
} from "../wallet/solana/provider";
import { createSolanaConnection, normalizeSolanaNetwork } from "../wallet/solana/connection";

export function getInjectedSolanaProvider() {
  if (typeof window === "undefined") return null;
  const candidates = [
    window.phantom && window.phantom.solana,
    window.solflare,
    window.backpack && window.backpack.solana,
    window.solana,
  ];
  return candidates.find((provider) => provider && typeof provider.connect === "function") || null;
}

function errorMessage(error, fallback) {
  return error && typeof error.message === "string" && error.message.trim()
    ? error.message
    : fallback;
}

export function parseSolAmount(amount) {
  if (typeof amount !== "string" || amount.length > 32 ||
      !/^(?:0|[1-9]\d*)(?:\.\d{1,9})?$/.test(amount)) {
    throw new Error("Enter a valid SOL amount with up to 9 decimal places.");
  }
  const [whole, fraction = ""] = amount.split(".");
  const lamports = BigInt(whole) * 1000000000n + BigInt((fraction + "0".repeat(9)).slice(0, 9) || "0");
  if (lamports <= 0n || lamports > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("SOL amount is outside the safe transaction range.");
  }
  return lamports;
}

function networkFromProvider(provider) {
  return normalizeSolanaNetwork(provider && provider.network
    ? provider.network
    : process.env.REACT_APP_SOLANA_NETWORK || "mainnet-beta");
}

export default function useSolanaWallet() {
  const [provider, setProvider] = useState(null);
  const [account, setAccount] = useState("");
  const [publicKey, setPublicKey] = useState(null);
  const [network, setNetwork] = useState("");
  const [connection, setConnection] = useState(null);
  const [balance, setBalance] = useState(null);
  const [balanceError, setBalanceError] = useState("");
  const [error, setError] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [transaction, setTransaction] = useState(null);
  const [transactionState, setTransactionState] = useState("idle");
  const [transactionError, setTransactionError] = useState("");
  const requestIdRef = useRef(0);
  const connectionGenerationRef = useRef(0);
  const transactionStatusRequestRef = useRef(0);
  const sendRequestRef = useRef(0);
  const providerRef = useRef(null);
  const accountRef = useRef("");
  const publicKeyRef = useRef(null);
  const connectionRef = useRef(null);
  const networkRef = useRef("");

  const loadBalance = useCallback(async (rpcConnection, walletPublicKey) => {
    if (!rpcConnection || !walletPublicKey) return null;
    const requestId = ++requestIdRef.current;
    setIsRefreshing(true);
    setBalanceError("");
    try {
      const result = await readSolanaBalance(rpcConnection, walletPublicKey, "confirmed");
      if (requestId === requestIdRef.current) {
        setBalance(result);
        setBalanceError("");
      }
      return result;
    } catch (loadError) {
      if (requestId === requestIdRef.current) {
        setBalance(null);
        setBalanceError(errorMessage(loadError, "Unable to read SOL balance."));
      }
      return null;
    } finally {
      if (requestId === requestIdRef.current) setIsRefreshing(false);
    }
  }, []);

  const refreshBalance = useCallback(() => {
    return loadBalance(connectionRef.current, publicKeyRef.current);
  }, [loadBalance]);

  const connect = useCallback(async () => {
    const connectionGeneration = ++connectionGenerationRef.current;
    transactionStatusRequestRef.current += 1;
    sendRequestRef.current += 1;
    setIsSubmitting(false);
    requestIdRef.current += 1;
    const injectedProvider = getInjectedSolanaProvider();
    if (!injectedProvider) {
      setError("No compatible Solana wallet was detected. Install or unlock Phantom, then try again.");
      return null;
    }
    setIsConnecting(true);
    setError("");
    providerRef.current = injectedProvider;
    setProvider(injectedProvider);
    try {
      const connected = await connectSolanaWallet(injectedProvider);
      if (connectionGeneration !== connectionGenerationRef.current) return null;
      const nextNetwork = networkFromProvider(injectedProvider);
      const nextConnection = createSolanaConnection(nextNetwork);
      providerRef.current = injectedProvider;
      accountRef.current = connected.address;
      publicKeyRef.current = connected.publicKey instanceof PublicKey
        ? connected.publicKey
        : new PublicKey(connected.address);
      networkRef.current = nextNetwork;
      connectionRef.current = nextConnection;
      setAccount(connected.address);
      setPublicKey(publicKeyRef.current);
      setNetwork(nextNetwork);
      setConnection(nextConnection);
      setTransaction(null);
      setTransactionState("idle");
      setTransactionError("");
      await loadBalance(nextConnection, publicKeyRef.current);
      if (connectionGeneration !== connectionGenerationRef.current) return null;
      return connected;
    } catch (connectError) {
      if (connectionGeneration === connectionGenerationRef.current) {
        setError(errorMessage(connectError, "Unable to connect the Solana wallet."));
      }
      return null;
    } finally {
      if (connectionGeneration === connectionGenerationRef.current) setIsConnecting(false);
    }
  }, [loadBalance]);

  const disconnect = useCallback(() => {
    connectionGenerationRef.current += 1;
    transactionStatusRequestRef.current += 1;
    sendRequestRef.current += 1;
    requestIdRef.current += 1;
    providerRef.current = null;
    accountRef.current = "";
    publicKeyRef.current = null;
    connectionRef.current = null;
    networkRef.current = "";
    setProvider(null);
    setAccount("");
    setPublicKey(null);
    setNetwork("");
    setConnection(null);
    setBalance(null);
    setBalanceError("");
    setError("");
    setTransaction(null);
    setTransactionState("idle");
    setTransactionError("");
    setIsRefreshing(false);
    setIsConnecting(false);
    setIsSubmitting(false);
  }, []);

  const send = useCallback(async ({ to, amount }) => {
    const walletProvider = providerRef.current;
    const walletPublicKey = publicKeyRef.current;
    const rpcConnection = connectionRef.current;
    const sendNetwork = networkRef.current;
    const senderAddress = accountRef.current;
    const connectionGeneration = connectionGenerationRef.current;
    if (!walletProvider || !walletPublicKey || !rpcConnection) {
      setError("Connect a Solana wallet before sending.");
      return null;
    }
    if (!balance) {
      setError("Wait for a verified SOL balance before sending.");
      return null;
    }
    if (transaction && transactionState !== "confirmed" && transactionState !== "failed") {
      setError("Check the existing transaction before sending another.");
      return null;
    }
    const requestId = ++sendRequestRef.current;
    transactionStatusRequestRef.current += 1;
    setIsSubmitting(true);
    setError("");
    setTransactionError("");
    try {
      const recipientAddress = normalizeSolanaAddress(to.trim());
      const recipientPublicKey = new PublicKey(recipientAddress);
      const lamports = parseSolAmount(amount.trim());
      const latestBlockhash = await rpcConnection.getLatestBlockhash("confirmed");
      const preparedTransaction = new Transaction().add(SystemProgram.transfer({
        fromPubkey: walletPublicKey,
        toPubkey: recipientPublicKey,
        lamports: Number(lamports),
      }));
      preparedTransaction.feePayer = walletPublicKey;
      preparedTransaction.recentBlockhash = latestBlockhash.blockhash;
      const result = await sendSolanaTransaction(walletProvider, preparedTransaction, {
        preflightCommitment: "confirmed",
      });
      if (requestId !== sendRequestRef.current ||
          connectionGeneration !== connectionGenerationRef.current ||
          providerRef.current !== walletProvider) return null;
      const nextTransaction = {
        signature: result.signature,
        network: sendNetwork,
        from: senderAddress,
        blockhash: latestBlockhash.blockhash,
        lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
      };
      setTransaction(nextTransaction);
      setTransactionState("submitted");
      setBalance(null);
      return nextTransaction;
    } catch (sendError) {
      if (requestId === sendRequestRef.current &&
          connectionGeneration === connectionGenerationRef.current) {
        setError(errorMessage(sendError, "SOL transaction was not submitted."));
      }
      return null;
    } finally {
      if (requestId === sendRequestRef.current &&
          connectionGeneration === connectionGenerationRef.current) {
        setIsSubmitting(false);
      }
    }
  }, [balance, transaction, transactionState]);

  const refreshTransactionStatus = useCallback(async () => {
    if (!transaction) return "idle";
    const requestId = ++transactionStatusRequestRef.current;
    const checkedTransaction = transaction;
    setTransactionError("");
    try {
      const statusConnection = checkedTransaction.network === networkRef.current
        ? connectionRef.current
        : createSolanaConnection(checkedTransaction.network);
      if (!statusConnection) return "idle";
      const result = await getSolanaSignatureStatus(statusConnection, checkedTransaction.signature);
      if (requestId !== transactionStatusRequestRef.current) return transactionState;
      setTransactionState(result.state);
      if (result.state === "confirmed" &&
          checkedTransaction.network === networkRef.current &&
          checkedTransaction.from === accountRef.current &&
          connectionRef.current && publicKeyRef.current) {
        await loadBalance(connectionRef.current, publicKeyRef.current);
      }
      if (result.state === "failed" && requestId === transactionStatusRequestRef.current) {
        setTransactionError("The Solana network reported a failed transaction.");
      }
      return result.state;
    } catch (statusError) {
      if (requestId === transactionStatusRequestRef.current) {
        setTransactionError(errorMessage(statusError, "Unable to read Solana transaction status."));
      }
      return transactionState;
    }
  }, [loadBalance, transaction, transactionState]);

  useEffect(() => {
    if (!provider) return undefined;
    const onAccountChanged = (accountValue) => {
      transactionStatusRequestRef.current += 1;
      requestIdRef.current += 1;
      const nextAccount = Array.isArray(accountValue) ? accountValue[0] : accountValue;
      if (!nextAccount) {
        accountRef.current = "";
        publicKeyRef.current = null;
        setAccount("");
        setPublicKey(null);
        setBalance(null);
        return;
      }
      try {
        const address = normalizeSolanaAddress(typeof nextAccount === "string" ? nextAccount : nextAccount.toBase58());
        const nextPublicKey = new PublicKey(address);
        accountRef.current = address;
        publicKeyRef.current = nextPublicKey;
        setAccount(address);
        setPublicKey(nextPublicKey);
        loadBalance(connectionRef.current, nextPublicKey);
      } catch (accountError) {
        setError(errorMessage(accountError, "Wallet returned an invalid Solana account."));
      }
    };
    const onNetworkChanged = (nextNetwork) => {
      transactionStatusRequestRef.current += 1;
      requestIdRef.current += 1;
      try {
        const normalizedNetwork = normalizeSolanaNetwork(nextNetwork);
        const nextConnection = createSolanaConnection(normalizedNetwork);
        networkRef.current = normalizedNetwork;
        connectionRef.current = nextConnection;
        setNetwork(normalizedNetwork);
        setConnection(nextConnection);
        setBalance(null);
        if (publicKeyRef.current) loadBalance(nextConnection, publicKeyRef.current);
      } catch (networkError) {
        setNetwork("");
        setConnection(null);
        connectionRef.current = null;
        setBalance(null);
        setError(errorMessage(networkError, "Wallet switched to an unsupported Solana network."));
      }
    };
    const onDisconnect = () => disconnect();
    if (typeof provider.on === "function") {
      provider.on("accountChanged", onAccountChanged);
      provider.on("accountsChanged", onAccountChanged);
      provider.on("networkChanged", onNetworkChanged);
      provider.on("disconnect", onDisconnect);
    }
    return () => {
      if (typeof provider.removeListener === "function") {
        provider.removeListener("accountChanged", onAccountChanged);
        provider.removeListener("accountsChanged", onAccountChanged);
        provider.removeListener("networkChanged", onNetworkChanged);
        provider.removeListener("disconnect", onDisconnect);
      } else if (typeof provider.off === "function") {
        provider.off("accountChanged", onAccountChanged);
        provider.off("accountsChanged", onAccountChanged);
        provider.off("networkChanged", onNetworkChanged);
        provider.off("disconnect", onDisconnect);
      }
    };
  }, [provider, disconnect, loadBalance]);

  return {
    account,
    publicKey,
    network,
    balance,
    balanceError,
    error,
    hasProvider: Boolean(provider),
    isConnected: Boolean(provider && account && network),
    isRpcReady: Boolean(connection),
    isConnecting,
    isRefreshing,
    isSubmitting,
    transaction,
    transactionState,
    transactionError,
    connect,
    disconnect,
    refreshBalance,
    send,
    refreshTransactionStatus,
  };
}
