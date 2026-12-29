import { useCallback, useEffect, useRef, useState } from "react";
import {
  connectBitcoinWallet,
  normalizeBitcoinAddress,
  normalizeBitcoinNetwork,
  readBitcoinBalance,
  sendBitcoinTransaction,
} from "../wallet/bitcoin/provider";

export function getInjectedBitcoinProvider() {
  if (typeof window === "undefined") return null;
  const provider = window.unisat;
  return provider && typeof provider.requestAccounts === "function" ? provider : null;
}

function errorMessage(error, fallback) {
  if (!error || typeof error !== "object") return fallback;
  const descriptor = Object.getOwnPropertyDescriptor(error, "message");
  const message = descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
  return typeof message === "string" && message.trim() ? message : fallback;
}

export default function useBitcoinWallet() {
  const [provider, setProvider] = useState(null);
  const [account, setAccount] = useState("");
  const [network, setNetwork] = useState("");
  const [balance, setBalance] = useState(null);
  const [balanceError, setBalanceError] = useState("");
  const [error, setError] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [transaction, setTransaction] = useState(null);
  const requestIdRef = useRef(0);
  const connectionGenerationRef = useRef(0);
  const sendRequestRef = useRef(0);
  const providerRef = useRef(null);
  const accountRef = useRef("");
  const networkRef = useRef("");

  const loadBalance = useCallback(async (walletProvider, walletAddress) => {
    if (!walletProvider || !walletAddress) return null;
    const requestId = ++requestIdRef.current;
    setIsRefreshing(true);
    setBalanceError("");
    try {
      const result = await readBitcoinBalance(walletProvider, walletAddress);
      if (requestId === requestIdRef.current) {
        setBalance(result);
        setBalanceError("");
      }
      return result;
    } catch (loadError) {
      if (requestId === requestIdRef.current) {
        setBalance(null);
        setBalanceError(errorMessage(loadError, "Unable to read Bitcoin balance."));
      }
      return null;
    } finally {
      if (requestId === requestIdRef.current) setIsRefreshing(false);
    }
  }, []);

  const refreshBalance = useCallback(() => {
    return loadBalance(providerRef.current, accountRef.current);
  }, [loadBalance]);

  const connect = useCallback(async () => {
    const connectionGeneration = ++connectionGenerationRef.current;
    sendRequestRef.current += 1;
    setIsSubmitting(false);
    const injectedProvider = getInjectedBitcoinProvider();
    if (!injectedProvider) {
      setError("No compatible Bitcoin wallet was detected. Install or unlock Unisat, then try again.");
      return null;
    }
    setIsConnecting(true);
    setError("");
    providerRef.current = injectedProvider;
    setProvider(injectedProvider);
    try {
      const connected = await connectBitcoinWallet(injectedProvider);
      if (connectionGeneration !== connectionGenerationRef.current) return null;
      const currentNetwork = normalizeBitcoinNetwork(await injectedProvider.getNetwork());
      const currentAccounts = await injectedProvider.getAccounts();
      if (connectionGeneration !== connectionGenerationRef.current) return null;
      if (!Array.isArray(currentAccounts) || currentAccounts.length === 0) {
        throw new Error("Bitcoin wallet no longer has an authorized account.");
      }
      const address = normalizeBitcoinAddress(currentAccounts[0], currentNetwork);
      accountRef.current = address;
      networkRef.current = currentNetwork;
      setAccount(address);
      setNetwork(currentNetwork);
      setError("");
      setBalanceError("");
      setTransaction(null);
      await loadBalance(injectedProvider, address);
      if (connectionGeneration !== connectionGenerationRef.current) return null;
      return { ...connected, address, network: currentNetwork };
    } catch (connectError) {
      if (connectionGeneration === connectionGenerationRef.current) {
        setError(errorMessage(connectError, "Unable to connect the Bitcoin wallet."));
      }
      return null;
    } finally {
      if (connectionGeneration === connectionGenerationRef.current) setIsConnecting(false);
    }
  }, [loadBalance]);

  const disconnect = useCallback(() => {
    connectionGenerationRef.current += 1;
    sendRequestRef.current += 1;
    requestIdRef.current += 1;
    setIsConnecting(false);
    providerRef.current = null;
    accountRef.current = "";
    networkRef.current = "";
    setProvider(null);
    setAccount("");
    setNetwork("");
    setBalance(null);
    setBalanceError("");
    setError("");
    setTransaction(null);
    setIsRefreshing(false);
    setIsSubmitting(false);
  }, []);

  const send = useCallback(async ({ to, amount }) => {
    const walletProvider = providerRef.current;
    const sender = accountRef.current;
    const connectionGeneration = connectionGenerationRef.current;
    if (!walletProvider || !sender || !networkRef.current) {
      setError("Connect a Bitcoin wallet before sending.");
      return null;
    }
    const requestId = ++sendRequestRef.current;
    setIsSubmitting(true);
    setError("");
    try {
      const result = await sendBitcoinTransaction(walletProvider, {
        from: sender,
        to,
        amount,
      });
      if (requestId !== sendRequestRef.current ||
          connectionGeneration !== connectionGenerationRef.current ||
          providerRef.current !== walletProvider) return null;
      setTransaction(result);
      return result;
    } catch (sendError) {
      if (requestId === sendRequestRef.current &&
          connectionGeneration === connectionGenerationRef.current) {
        setError(errorMessage(sendError, "Bitcoin transaction was not submitted."));
      }
      return null;
    } finally {
      if (requestId === sendRequestRef.current &&
          connectionGeneration === connectionGenerationRef.current) {
        setIsSubmitting(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!provider) return undefined;
    const onDisconnect = () => disconnect();
    const onAccountsChanged = (accounts) => {
      requestIdRef.current += 1;
      setIsRefreshing(false);
      setBalanceError("");
      if (!Array.isArray(accounts) || accounts.length === 0) {
        accountRef.current = "";
        setAccount("");
        setBalance(null);
        setError("");
        return;
      }
      try {
        const address = normalizeBitcoinAddress(accounts[0], networkRef.current);
        accountRef.current = address;
        setAccount(address);
        setError("");
        setBalanceError("");
        loadBalance(provider, address);
      } catch (accountError) {
        accountRef.current = "";
        setAccount("");
        setBalance(null);
        setError(errorMessage(accountError, "Wallet returned an invalid Bitcoin address."));
      }
    };
    const onNetworkChanged = (nextNetwork) => {
      requestIdRef.current += 1;
      setIsRefreshing(false);
      setBalanceError("");
      try {
        const normalizedNetwork = normalizeBitcoinNetwork(nextNetwork);
        networkRef.current = normalizedNetwork;
        setNetwork(normalizedNetwork);
        setError("");
        setBalanceError("");
        setBalance(null);
        if (accountRef.current) {
          const address = normalizeBitcoinAddress(accountRef.current, normalizedNetwork);
          loadBalance(provider, address);
        }
      } catch (networkError) {
        accountRef.current = "";
        networkRef.current = "";
        setAccount("");
        setNetwork("");
        setBalance(null);
        setError(errorMessage(networkError, "Wallet switched to an unsupported Bitcoin network."));
      }
    };
    if (typeof provider.on === "function") {
      provider.on("accountsChanged", onAccountsChanged);
      provider.on("networkChanged", onNetworkChanged);
      provider.on("disconnect", onDisconnect);
    }
    return () => {
      if (typeof provider.removeListener === "function") {
        provider.removeListener("accountsChanged", onAccountsChanged);
        provider.removeListener("networkChanged", onNetworkChanged);
        provider.removeListener("disconnect", onDisconnect);
      } else if (typeof provider.off === "function") {
        provider.off("accountsChanged", onAccountsChanged);
        provider.off("networkChanged", onNetworkChanged);
        provider.off("disconnect", onDisconnect);
      }
    };
  }, [provider, loadBalance, disconnect]);

  return {
    account,
    network,
    balance,
    balanceError,
    error,
    hasProvider: Boolean(provider),
    isConnected: Boolean(provider && account && network),
    isConnecting,
    isRefreshing,
    isSubmitting,
    transaction,
    connect,
    disconnect,
    refreshBalance,
    send,
  };
}
