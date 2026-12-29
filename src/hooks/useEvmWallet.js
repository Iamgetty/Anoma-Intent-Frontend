import { useCallback, useEffect, useRef, useState } from "react";
import {
  connectEvmWallet,
  getTransactionReceipt,
  normalizeEvmAddress,
  readNativeBalance,
  sendNativeTransaction,
} from "../wallet/evm/provider";
import { EVM_CHAINS, getEvmChain } from "../wallet/evm/chains";

export function getInjectedEvmProvider() {
  if (typeof window === "undefined") return null;
  const candidates = [
    window.ethereum,
    window.phantom && window.phantom.ethereum,
    window.coinbaseWalletExtension,
  ];
  return candidates.find((provider) => provider && typeof provider.request === "function") || null;
}

function getErrorMessage(error, fallback) {
  if (!error || typeof error !== "object") return fallback;
  const descriptor = Object.getOwnPropertyDescriptor(error, "message");
  const message = descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
  return typeof message === "string" && message.trim() ? message : fallback;
}

export default function useEvmWallet() {
  const [provider, setProvider] = useState(null);
  const [account, setAccount] = useState("");
  const [chain, setChain] = useState(null);
  const [balance, setBalance] = useState(null);
  const [balanceError, setBalanceError] = useState("");
  const [error, setError] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSwitchingNetwork, setIsSwitchingNetwork] = useState(false);
  const [isRefreshingBalance, setIsRefreshingBalance] = useState(false);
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

  const loadBalance = useCallback(async (walletProvider, walletAddress) => {
    if (!walletProvider || !walletAddress) return null;
    const requestId = ++requestIdRef.current;
    setIsRefreshingBalance(true);
    setBalanceError("");
    try {
      const result = await readNativeBalance(walletProvider, walletAddress);
      if (requestId === requestIdRef.current) {
        setBalance(result);
        setBalanceError("");
      }
      return result;
    } catch (loadError) {
      if (requestId === requestIdRef.current) {
        setBalance(null);
        setBalanceError(getErrorMessage(loadError, "Unable to read the wallet balance."));
      }
      return null;
    } finally {
      if (requestId === requestIdRef.current) setIsRefreshingBalance(false);
    }
  }, []);

  const refreshBalance = useCallback(() => {
    return loadBalance(providerRef.current, accountRef.current);
  }, [loadBalance]);

  const connect = useCallback(async () => {
    const connectionGeneration = ++connectionGenerationRef.current;
    sendRequestRef.current += 1;
    setIsSubmitting(false);
    transactionStatusRequestRef.current += 1;
    const injectedProvider = getInjectedEvmProvider();
    if (!injectedProvider) {
      setError("No EVM wallet was detected. Install or unlock a browser wallet, then try again.");
      return null;
    }
    setIsConnecting(true);
    setError("");
    setBalanceError("");
    providerRef.current = injectedProvider;
    setProvider(injectedProvider);
    try {
      const connected = await connectEvmWallet(injectedProvider);
      if (connectionGeneration !== connectionGenerationRef.current) return null;
      accountRef.current = connected.address;
      setAccount(connected.address);
      setChain(connected.chain);
      setTransaction(null);
      setTransactionState("idle");
      setTransactionError("");
      await loadBalance(injectedProvider, connected.address);
      if (connectionGeneration !== connectionGenerationRef.current) return null;
      return connected;
    } catch (connectError) {
      if (connectionGeneration === connectionGenerationRef.current) {
        setError(getErrorMessage(connectError, "Unable to connect the EVM wallet."));
      }
      return null;
    } finally {
      if (connectionGeneration === connectionGenerationRef.current) setIsConnecting(false);
    }
  }, [loadBalance]);

  const disconnect = useCallback(() => {
    connectionGenerationRef.current += 1;
    sendRequestRef.current += 1;
    transactionStatusRequestRef.current += 1;
    requestIdRef.current += 1;
    setIsConnecting(false);
    setIsSwitchingNetwork(false);
    providerRef.current = null;
    accountRef.current = "";
    setProvider(null);
    setAccount("");
    setChain(null);
    setBalance(null);
    setBalanceError("");
    setError("");
    setTransaction(null);
    setTransactionState("idle");
    setTransactionError("");
    setIsRefreshingBalance(false);
    setIsSubmitting(false);
  }, []);

  const switchNetwork = useCallback(async (chainId) => {
    const connectionGeneration = connectionGenerationRef.current;
    transactionStatusRequestRef.current += 1;
    const walletProvider = providerRef.current || getInjectedEvmProvider();
    const targetChain = getEvmChain(chainId);
    if (!walletProvider || !targetChain) {
      setError("Choose a supported EVM network and connect a wallet.");
      return false;
    }
    setIsSwitchingNetwork(true);
    setError("");
    try {
      await walletProvider.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: targetChain.chainIdHex }],
      });
      if (connectionGeneration !== connectionGenerationRef.current) return false;
      const accounts = await walletProvider.request({ method: "eth_accounts" });
      if (connectionGeneration !== connectionGenerationRef.current) return false;
      if (!Array.isArray(accounts) || accounts.length === 0) {
        requestIdRef.current += 1;
        accountRef.current = "";
        setAccount("");
        setError("Network switched. Connect your wallet account to continue.");
        setChain(targetChain);
        setBalance(null);
        setBalanceError("");
        setIsRefreshingBalance(false);
        return false;
      }
      const nextAccount = normalizeEvmAddress(accounts[0]);
      const actualChain = getEvmChain(await walletProvider.request({ method: "eth_chainId" }));
      if (connectionGeneration !== connectionGenerationRef.current) return false;
      if (!actualChain || actualChain.chainId !== targetChain.chainId) {
        throw new Error("Wallet did not switch to the requested network.");
      }
      providerRef.current = walletProvider;
      accountRef.current = nextAccount;
      setProvider(walletProvider);
      setAccount(nextAccount);
      setChain(actualChain);
      await loadBalance(walletProvider, nextAccount);
      if (connectionGeneration !== connectionGenerationRef.current) return false;
      return true;
    } catch (switchError) {
      if (connectionGeneration !== connectionGenerationRef.current) return false;
      const codeDescriptor = switchError && typeof switchError === "object"
        ? Object.getOwnPropertyDescriptor(switchError, "code")
        : null;
      const code = codeDescriptor && Object.prototype.hasOwnProperty.call(codeDescriptor, "value")
        ? codeDescriptor.value
        : undefined;
      const message = code === 4902
        ? "This network is not added to your wallet yet. Add it in the wallet, then retry."
        : getErrorMessage(switchError, "Unable to switch EVM network.");
      setError(message);
      return false;
    } finally {
      if (connectionGeneration === connectionGenerationRef.current) setIsSwitchingNetwork(false);
    }
  }, [loadBalance]);

  const send = useCallback(async ({ to, amount }) => {
    const walletProvider = providerRef.current;
    const sender = accountRef.current;
    const connectionGeneration = connectionGenerationRef.current;
    if (!walletProvider || !sender || !chain) {
      setError("Connect a supported EVM wallet before sending.");
      return null;
    }
    const requestId = ++sendRequestRef.current;
    transactionStatusRequestRef.current += 1;
    setIsSubmitting(true);
    setError("");
    setTransactionError("");
    try {
      const result = await sendNativeTransaction(walletProvider, {
        from: sender,
        to,
        amount,
      });
      if (requestId !== sendRequestRef.current ||
          connectionGeneration !== connectionGenerationRef.current ||
          providerRef.current !== walletProvider) return null;
      setTransaction({ hash: result.hash, chain: result.chain });
      setTransactionState("submitted");
      return result;
    } catch (sendError) {
      if (requestId === sendRequestRef.current &&
          connectionGeneration === connectionGenerationRef.current) {
        setError(getErrorMessage(sendError, "Wallet transaction was not submitted."));
      }
      return null;
    } finally {
      if (requestId === sendRequestRef.current &&
          connectionGeneration === connectionGenerationRef.current) {
        setIsSubmitting(false);
      }
    }
  }, [chain]);

  const refreshTransactionStatus = useCallback(async () => {
    const checkedProvider = providerRef.current;
    const checkedAccount = accountRef.current;
    const checkedTransaction = transaction;
    if (!checkedProvider || !checkedTransaction) return "idle";
    const requestId = ++transactionStatusRequestRef.current;
    setTransactionError("");
    try {
      const currentChain = getEvmChain(await checkedProvider.request({ method: "eth_chainId" }));
      if (requestId !== transactionStatusRequestRef.current) return transactionState;
      if (!currentChain || currentChain.chainId !== checkedTransaction.chain.chainId) {
        setTransactionError(`Switch to ${checkedTransaction.chain.name} to check confirmation.`);
        return transactionState;
      }
      const receipt = await getTransactionReceipt(checkedProvider, checkedTransaction.hash, checkedTransaction.chain);
      if (requestId !== transactionStatusRequestRef.current) return transactionState;
      if (!receipt) {
        setTransactionState("pending");
        return "pending";
      }
      const statusDescriptor = Object.getOwnPropertyDescriptor(receipt, "status");
      const status = statusDescriptor && Object.prototype.hasOwnProperty.call(statusDescriptor, "value") &&
        typeof statusDescriptor.value === "string" ? statusDescriptor.value.toLowerCase() : "";
      if (status === "0x1" || status === "0x01") {
        setTransactionState("confirmed");
        await loadBalance(checkedProvider, checkedAccount);
        return "confirmed";
      }
      if (status === "0x0" || status === "0x00") {
        setTransactionState("failed");
        setTransactionError("The network included the transaction, but execution failed.");
        return "failed";
      }
      setTransactionState("pending");
      return "pending";
    } catch (receiptError) {
      if (requestId === transactionStatusRequestRef.current) {
        setTransactionError(getErrorMessage(receiptError, "Unable to read transaction status."));
      }
      return transactionState;
    }
  }, [loadBalance, transaction, transactionState]);

  useEffect(() => {
    if (!provider) return undefined;
    const onAccountsChanged = (accounts) => {
      transactionStatusRequestRef.current += 1;
      requestIdRef.current += 1;
      if (!Array.isArray(accounts) || accounts.length === 0) {
        accountRef.current = "";
        setAccount("");
        setBalance(null);
        setError("");
        setBalanceError("");
        setIsRefreshingBalance(false);
        return;
      }
      try {
        const nextAccount = normalizeEvmAddress(accounts[0]);
        accountRef.current = nextAccount;
        setAccount(nextAccount);
        setError("");
        setBalanceError("");
        loadBalance(provider, nextAccount);
      } catch (accountError) {
        accountRef.current = "";
        setAccount("");
        setBalance(null);
        setBalanceError("");
        setIsRefreshingBalance(false);
        setError(getErrorMessage(accountError, "Wallet returned an invalid account."));
      }
    };
    const onChainChanged = (chainId) => {
      transactionStatusRequestRef.current += 1;
      requestIdRef.current += 1;
      setIsRefreshingBalance(false);
      const nextChain = getEvmChain(chainId);
      setChain(nextChain);
      setBalance(null);
      if (!nextChain) {
        setError("This EVM network is not currently supported.");
        setBalanceError("");
        return;
      }
      setError("");
      setBalanceError("");
      if (accountRef.current) loadBalance(provider, accountRef.current);
    };
    const onDisconnect = () => disconnect();
    if (typeof provider.on === "function") {
      provider.on("accountsChanged", onAccountsChanged);
      provider.on("chainChanged", onChainChanged);
      provider.on("disconnect", onDisconnect);
    }
    return () => {
      if (typeof provider.removeListener === "function") {
        provider.removeListener("accountsChanged", onAccountsChanged);
        provider.removeListener("chainChanged", onChainChanged);
        provider.removeListener("disconnect", onDisconnect);
      } else if (typeof provider.off === "function") {
        provider.off("accountsChanged", onAccountsChanged);
        provider.off("chainChanged", onChainChanged);
        provider.off("disconnect", onDisconnect);
      }
    };
  }, [provider, disconnect, loadBalance]);

  return {
    account,
    chain,
    supportedChains: EVM_CHAINS,
    balance,
    balanceError,
    error,
    hasProvider: Boolean(provider),
    isConnected: Boolean(provider && account && chain),
    isConnecting,
    isSwitchingNetwork,
    isRefreshingBalance,
    isSubmitting,
    transaction,
    transactionState,
    transactionError,
    connect,
    disconnect,
    switchNetwork,
    refreshBalance,
    send,
    refreshTransactionStatus,
  };
}
