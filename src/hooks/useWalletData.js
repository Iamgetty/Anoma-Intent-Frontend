import { useCallback, useEffect, useState } from "react";
import {
  getBalance,
  getIntents,
  getPrices,
  getTransactions,
} from "../api/client";

export default function useWalletData(user, refreshIntervalMs = 15000) {
  const [balance, setBalance] = useState(null);
  const [prices, setPrices] = useState({});
  const [txs, setTxs] = useState([]);
  const [intents, setIntents] = useState([]);

  const loadData = useCallback((signal) => {
    getBalance(user, { signal })
      .then((data) => {
        if (!signal || !signal.aborted) setBalance(data);
      })
      .catch(() => {
        if (!signal || !signal.aborted) setBalance(null);
      });

    getTransactions({ signal })
      .then((data) => {
        if (!signal || !signal.aborted) setTxs(data);
      })
      .catch(() => {
        if (!signal || !signal.aborted) setTxs([]);
      });

    getIntents({ signal })
      .then((data) => {
        if (!signal || !signal.aborted) setIntents(data);
      })
      .catch(() => {
        if (!signal || !signal.aborted) setIntents([]);
      });
  }, [user]);

  const loadPrices = useCallback((signal) => {
    getPrices({ signal })
      .then((data) => {
        if (!signal || !signal.aborted) setPrices(data);
      })
      .catch(() => {
        if (!signal || !signal.aborted) setPrices({});
      });
  }, []);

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
  }, [loadData, loadPrices, refreshIntervalMs]);

  return { balance, prices, txs, intents, setBalance, setTxs, setIntents };
}
