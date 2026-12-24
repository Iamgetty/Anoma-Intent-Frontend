import { filterAccountIntents, filterAccountTransactions } from "../domain/activity";
import { formatApiError } from "../domain/apiErrorMessage";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getBalance,
  getIntents,
  getPrices,
  getTransactions,
} from "../api/client";

export default function useWalletData(user, refreshIntervalMs = 15000) {
  const [dataUser, setDataUser] = useState(user);
  const [balance, setBalance] = useState(null);
  const [prices, setPrices] = useState({});
  const [txs, setTxs] = useState([]);
  const [intents, setIntents] = useState([]);
  const [balanceError, setBalanceError] = useState(null);
  const [transactionsError, setTransactionsError] = useState(null);
  const [intentsError, setIntentsError] = useState(null);
  const [pricesError, setPricesError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const priceRequestIdRef = useRef(0);
  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  const loadData = useCallback((signal) => {
    setBalance(null);
    setBalanceError(null);
    setTransactionsError(null);
    setIntentsError(null);
    getBalance(user, { signal })
      .then((data) => {
        if (!signal || !signal.aborted) {
          setBalance(data);
          setBalanceError(null);
        }
      })
      .catch((error) => {
        if (!signal || !signal.aborted) {
          setBalance(null);
          setBalanceError(formatApiError(error, "Unable to load balances."));
        }
      });

    getTransactions({ signal })
      .then((data) => {
        if (!signal || !signal.aborted) {
          setTxs(filterAccountTransactions(data, user));
          setTransactionsError(null);
        }
      })
      .catch((error) => {
        if (!signal || !signal.aborted) {
          setTxs([]);
          setTransactionsError(formatApiError(error, "Unable to load transactions."));
        }
      });

    getIntents({ signal })
      .then((data) => {
        if (!signal || !signal.aborted) {
          setIntents(filterAccountIntents(data, user));
          setIntentsError(null);
        }
      })
      .catch((error) => {
        if (!signal || !signal.aborted) {
          setIntents([]);
          setIntentsError(formatApiError(error, "Unable to load intents."));
        }
      });
  }, [user]);

  const loadPrices = useCallback((signal) => {
    const requestId = ++priceRequestIdRef.current;
    setPricesError(null);
    getPrices({ signal })
      .then((data) => {
        if ((!signal || !signal.aborted) && requestId === priceRequestIdRef.current) {
          setPrices(data);
          setPricesError(null);
        }
      })
      .catch((error) => {
        if ((!signal || !signal.aborted) && requestId === priceRequestIdRef.current) {
          // Keep the last successful quote set visible; a failed refresh must not
          // turn previously priced holdings into apparently unpriced assets.
          setPricesError(formatApiError(error, "Unable to refresh market prices."));
        }
      });
  }, []);

  useEffect(() => {
    setDataUser(user);
    setBalance(null);
    setTxs([]);
    setIntents([]);
    setBalanceError(null);
    setTransactionsError(null);
    setIntentsError(null);
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    loadPrices(controller.signal);
    const interval = refreshIntervalMs > 0
      ? setInterval(() => loadPrices(controller.signal), refreshIntervalMs)
      : null;
    return () => {
      controller.abort();
      if (interval) clearInterval(interval);
    };
  }, [loadData, loadPrices, refreshIntervalMs, refreshKey]);

  const accountMatches = dataUser === user;
  return {
    balance: accountMatches ? balance : null,
    prices,
    txs: accountMatches ? txs : [],
    intents: accountMatches ? intents : [],
    setBalance,
    setTxs,
    setIntents,
    balanceError: accountMatches ? balanceError : null,
    transactionsError: accountMatches ? transactionsError : null,
    intentsError: accountMatches ? intentsError : null,
    pricesError,
    refresh,
  };
}
