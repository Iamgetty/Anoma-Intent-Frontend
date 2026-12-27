import { filterAccountIntents, filterAccountTransactions } from "../domain/activity";
import { formatApiError } from "../domain/apiErrorMessage";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getBalance,
  getIntents,
  getPrices,
  getTransactions,
} from "../api/client";

function invokeRequest(requestFactory) {
  try {
    return Promise.resolve(requestFactory());
  } catch (error) {
    return Promise.reject(error);
  }
}

export default function useWalletData(user, refreshIntervalMs = 15000) {
  const [dataUser, setDataUser] = useState(user);
  const [balance, setBalanceState] = useState(null);
  const [balanceError, setBalanceError] = useState(null);
  const balanceRequestIdRef = useRef(0);
  const setBalance = useCallback((nextBalance) => {
    balanceRequestIdRef.current += 1;
    setBalanceState(nextBalance);
    setBalanceError(null);
  }, []);
  const [prices, setPrices] = useState({});
  const [txs, setTxsState] = useState([]);
  const [intents, setIntentsState] = useState([]);
  const transactionsRequestIdRef = useRef(0);
  const intentsRequestIdRef = useRef(0);
  const setTxs = useCallback((nextTransactions) => {
    transactionsRequestIdRef.current += 1;
    setTxsState(nextTransactions);
  }, []);
  const setIntents = useCallback((nextIntents) => {
    intentsRequestIdRef.current += 1;
    setIntentsState(nextIntents);
  }, []);
  const [transactionsError, setTransactionsError] = useState(null);
  const [intentsError, setIntentsError] = useState(null);
  const [pricesError, setPricesError] = useState(null);
  const [pricesFetchedAt, setPricesFetchedAt] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [balanceRefreshKey, setBalanceRefreshKey] = useState(0);
  const [activityRefreshKey, setActivityRefreshKey] = useState(0);
  const [pricesRefreshKey, setPricesRefreshKey] = useState(0);
  const priceRequestIdRef = useRef(0);
  const priceRequestInFlightRef = useRef(null);
  const priceRetryAfterAtRef = useRef(null);
  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);
  const refreshBalance = useCallback(() => setBalanceRefreshKey((value) => value + 1), []);
  const refreshActivity = useCallback(() => setActivityRefreshKey((value) => value + 1), []);
  const refreshPrices = useCallback(() => setPricesRefreshKey((value) => value + 1), []);

  const loadBalance = useCallback((signal) => {
    const requestId = ++balanceRequestIdRef.current;
    invokeRequest(() => getBalance(user, { signal }))
      .then((data) => {
        if ((!signal || !signal.aborted) && requestId === balanceRequestIdRef.current) {
          setBalanceState(data);
          setBalanceError(null);
        }
      })
      .catch((error) => {
        if ((!signal || !signal.aborted) && requestId === balanceRequestIdRef.current) setBalanceError(formatApiError(error, "Unable to load balances."));
      });
  }, [user]);

  const loadActivity = useCallback((signal) => {
    const transactionsRequestId = ++transactionsRequestIdRef.current;
    const intentsRequestId = ++intentsRequestIdRef.current;
    invokeRequest(() => getTransactions({ signal }))
      .then((data) => {
        if ((!signal || !signal.aborted) && transactionsRequestId === transactionsRequestIdRef.current) {
          setTxsState(filterAccountTransactions(data, user));
          setTransactionsError(null);
        }
      })
      .catch((error) => {
        if ((!signal || !signal.aborted) && transactionsRequestId === transactionsRequestIdRef.current) setTransactionsError(formatApiError(error, "Unable to load transactions."));
      });
    invokeRequest(() => getIntents({ signal }))
      .then((data) => {
        if ((!signal || !signal.aborted) && intentsRequestId === intentsRequestIdRef.current) {
          setIntentsState(filterAccountIntents(data, user));
          setIntentsError(null);
        }
      })
      .catch((error) => {
        if ((!signal || !signal.aborted) && intentsRequestId === intentsRequestIdRef.current) setIntentsError(formatApiError(error, "Unable to load intents."));
      });
  }, [user]);

  const loadPrices = useCallback((signal, skipIfInFlight = false) => {
    if (skipIfInFlight && priceRequestInFlightRef.current !== null) return;
    if (skipIfInFlight && priceRetryAfterAtRef.current !== null && Date.now() < priceRetryAfterAtRef.current) return;
    priceRetryAfterAtRef.current = null;
    const requestId = ++priceRequestIdRef.current;
    priceRequestInFlightRef.current = requestId;
    invokeRequest(() => getPrices({ signal }))
      .then((data) => {
        if ((!signal || !signal.aborted) && requestId === priceRequestIdRef.current) {
          setPrices(data);
          priceRetryAfterAtRef.current = null;
          setPricesFetchedAt(Date.now());
          setPricesError(null);
        }
      })
      .catch((error) => {
        if ((!signal || !signal.aborted) && requestId === priceRequestIdRef.current) {
          // Keep the last successful quote set visible; a failed refresh must not
          // turn previously priced holdings into apparently unpriced assets.
          const retryAfterMs = error && error.retryAfterMs;
          if (Number.isFinite(retryAfterMs) && retryAfterMs >= 0) {
            priceRetryAfterAtRef.current = Date.now() + retryAfterMs;
          }
          setPricesError(formatApiError(error, "Unable to refresh market prices."));
        }
      })
      .finally(() => {
        if (priceRequestInFlightRef.current === requestId) {
          priceRequestInFlightRef.current = null;
        }
      });
  }, []);

  useEffect(() => {
    setDataUser(user);
    balanceRequestIdRef.current += 1;
    setBalanceState(null);
    transactionsRequestIdRef.current += 1;
    intentsRequestIdRef.current += 1;
    setTxsState([]);
    setIntentsState([]);
    setBalanceError(null);
    setTransactionsError(null);
    setIntentsError(null);
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    loadBalance(controller.signal);
    return () => controller.abort();
  }, [loadBalance, refreshKey, balanceRefreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    loadActivity(controller.signal);
    return () => controller.abort();
  }, [loadActivity, refreshKey, activityRefreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    loadPrices(controller.signal);
    const interval = refreshIntervalMs > 0
      ? setInterval(() => loadPrices(controller.signal, true), refreshIntervalMs)
      : null;
    return () => {
      controller.abort();
      if (interval) clearInterval(interval);
    };
  }, [loadPrices, refreshIntervalMs, refreshKey, pricesRefreshKey]);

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
    pricesFetchedAt,
    refresh,
    refreshBalance,
    refreshActivity,
    refreshPrices,
  };
}
