import React, { useEffect, useMemo, useState } from "react";
import { createActivityCsv, createUnifiedActivityCsv, downloadActivityCsv } from "../domain/activityExport";
import { buildActivityView, collectActivityStatuses, getActivityStatusCounts } from "../domain/activityView";
import CopyableIdentifier from "./CopyableIdentifier";
import { getActivityStatus, getActivityTimestamp } from "../domain/activityPresentation";
import { paginateRecords } from "../domain/pagination";
import { buildUnifiedActivity } from "../domain/unifiedActivity";

function ownValue(record, field) {
  return record && typeof record === "object" && Object.prototype.hasOwnProperty.call(record, field)
    ? record[field]
    : undefined;
}

function stableIdentifier(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function displayScalar(value, fallback = "—") {
  if (typeof value === "string") return value.trim() ? value : fallback;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return fallback;
}

function PaginationControls({ label, pageInfo, onPageChange }) {
  if (pageInfo.pageCount <= 1) return null;
  return (
    <div role="group" aria-label={`${label} pagination`} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", margin: "8px 0 16px" }}>
      <span style={{ color: "#94a3b8", fontSize: "12px" }}>
        {pageInfo.start}–{pageInfo.end} of {pageInfo.total}
      </span>
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <button type="button" aria-label={`Previous ${label.toLowerCase()} page`} disabled={!pageInfo.hasPrevious} onClick={() => onPageChange(pageInfo.page - 1)}>Previous</button>
        <span aria-live="polite" style={{ fontSize: "12px" }}>Page {pageInfo.page} of {pageInfo.pageCount}</span>
        <button type="button" aria-label={`Next ${label.toLowerCase()} page`} disabled={!pageInfo.hasNext} onClick={() => onPageChange(pageInfo.page + 1)}>Next</button>
      </div>
    </div>
  );
}

function UnifiedActivityRow({ item, index }) {
  const record = item.record;
  const isTransfer = item.kind === "transfer";
  const identifier = isTransfer
    ? stableIdentifier(ownValue(record, "id"), ownValue(record, "hash"), ownValue(record, "tx_hash"))
    : stableIdentifier(ownValue(record, "id"), ownValue(record, "intent_id"));
  const timestamp = getActivityTimestamp(record);
  const status = getActivityStatus(record);
  const key = identifier || `${item.kind}-${timestamp || "undated"}-${index}`;

  return (
    <li key={key} style={{ marginBottom: "10px", background: "#1e293b", padding: "12px", borderRadius: "10px" }}>
      <strong>{isTransfer ? "Transfer" : "Intent"}</strong>
      {isTransfer ? (
        <>
          <p style={{ margin: "4px 0" }}>{displayScalar(ownValue(record, "from"))} → {displayScalar(ownValue(record, "to"))}</p>
          <p style={{ margin: "4px 0" }}>{displayScalar(ownValue(record, "amount"))} {displayScalar(ownValue(record, "token"), "")}</p>
        </>
      ) : (
        <>
          <p style={{ margin: "4px 0" }}>{displayScalar(ownValue(record, "maker"))} wants to swap {displayScalar(ownValue(record, "amount"))} {displayScalar(ownValue(record, "from_asset"))} → {displayScalar(ownValue(record, "to_asset"))}</p>
        </>
      )}
      {status && <p style={{ margin: "4px 0", color: "#fbbf24", fontSize: "12px" }}>Status: {status}</p>}
      {timestamp && <time dateTime={timestamp} style={{ display: "block", marginTop: "4px", color: "#94a3b8", fontSize: "12px" }}>{formatTimestamp(timestamp)}</time>}
      <CopyableIdentifier value={identifier} label={isTransfer ? "Transaction ID" : "Intent ID"} />
    </li>
  );
}

function unifiedActivityKey(item, index) {
  const record = item.record || {};
  const identifier = item.kind === "transfer"
    ? stableIdentifier(ownValue(record, "id"), ownValue(record, "hash"), ownValue(record, "tx_hash"))
    : stableIdentifier(ownValue(record, "id"), ownValue(record, "intent_id"));
  return `${item.kind}-${identifier || index}`;
}

function transactionKey(transaction, index) {
  const stableId = stableIdentifier(ownValue(transaction, "id"), ownValue(transaction, "hash"), ownValue(transaction, "tx_hash"));
  const timestamp = stableIdentifier(ownValue(transaction, "time"), ownValue(transaction, "ts"), ownValue(transaction, "created_at")) || "transaction";
  return stableId || `${timestamp}-${index}`;
}

function intentKey(intent, index) {
  const stableId = stableIdentifier(ownValue(intent, "id"), ownValue(intent, "intent_id"));
  const timestamp = stableIdentifier(ownValue(intent, "time"), ownValue(intent, "created_at")) || "intent";
  return stableId || `${timestamp}-${index}`;
}


function formatTimestamp(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toLocaleString() : null;
}

const MAX_SEARCH_FIELD_LENGTH = 2048;
const MAX_SEARCH_TEXT_LENGTH = 8192;

function searchableText(record) {
  const fields = [];
  let remaining = MAX_SEARCH_TEXT_LENGTH;
  const safeRecord = record && typeof record === "object" ? record : {};
  for (const key of Object.keys(safeRecord)) {
    if (remaining <= 0) break;
    const descriptor = Object.getOwnPropertyDescriptor(safeRecord, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) continue;
    const value = descriptor.value;
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") continue;
    const field = String(value).slice(0, Math.min(MAX_SEARCH_FIELD_LENGTH, remaining));
    if (!field) continue;
    fields.push(field);
    remaining -= field.length;
  }
  return fields.join(" ").toLocaleLowerCase();
}

export default function ActivityHistory({
  transactions = [],
  intents = [],
  transactionsError,
  intentsError,
  onRetry,
  accountId,
}) {
  const [query, setQuery] = useState("");
  const [activityType, setActivityType] = useState("all");
  const [activityOrder, setActivityOrder] = useState("newest");
  const [activityStatus, setActivityStatus] = useState("all");
  const [activityDirection, setActivityDirection] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [transferPage, setTransferPage] = useState(1);
  const [intentPage, setIntentPage] = useState(1);
  const [unifiedPage, setUnifiedPage] = useState(1);
  const [exportError, setExportError] = useState("");
  useEffect(() => {
    setTransferPage(1);
    setIntentPage(1);
    setUnifiedPage(1);
  }, [query, activityType, activityStatus, activityDirection, activityOrder, startDate, endDate, pageSize]);
  useEffect(() => {
    setQuery("");
    setActivityType("all");
    setActivityStatus("all");
    setActivityDirection("all");
    setActivityOrder("newest");
    setStartDate("");
    setEndDate("");
    setTransferPage(1);
    setIntentPage(1);
    setUnifiedPage(1);
    setExportError("");
  }, [accountId]);
  function exportVisibleActivity() {
    try {
      downloadActivityCsv(activityType === "timeline"
        ? createUnifiedActivityCsv(visibleTransactions, visibleIntents, activityOrder)
        : createActivityCsv(visibleTransactions, visibleIntents));
      setExportError("");
    } catch (error) {
      setExportError(error && typeof error.message === "string" && error.message ? error.message : "Unable to export activity.");
    }
  }
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredTransactions = useMemo(
    () => transactions.filter((item) => searchableText(item).includes(normalizedQuery)),
    [transactions, normalizedQuery]
  );
  const filteredIntents = useMemo(
    () => intents.filter((item) => searchableText(item).includes(normalizedQuery)),
    [intents, normalizedQuery]
  );

  const activityStatuses = useMemo(() => collectActivityStatuses(transactions, intents), [transactions, intents]);
  const activityStatusCounts = useMemo(() => getActivityStatusCounts(transactions, intents), [transactions, intents]);
  const activityView = useMemo(
    () => buildActivityView(filteredTransactions, filteredIntents, activityType, activityOrder, startDate, endDate, activityStatus, activityDirection, accountId),
    [filteredTransactions, filteredIntents, activityType, activityOrder, startDate, endDate, activityStatus, activityDirection, accountId]
  );
  const visibleTransactions = activityView.transactions;
  const visibleIntents = activityView.intents;
  const hasActiveFilters = Boolean(
    query || activityType !== "all" || activityStatus !== "all" || activityDirection !== "all" || activityOrder !== "newest" || startDate || endDate
  );

  function resetFilters() {
    setQuery("");
    setActivityType("all");
    setActivityStatus("all");
    setActivityDirection("all");
    setActivityOrder("newest");
    setStartDate("");
    setEndDate("");
  }
  const transferPagination = paginateRecords(visibleTransactions, transferPage, pageSize);
  const intentPagination = paginateRecords(visibleIntents, intentPage, pageSize);
  const unifiedActivity = useMemo(
    () => buildUnifiedActivity(visibleTransactions, visibleIntents, activityOrder),
    [visibleTransactions, visibleIntents, activityOrder]
  );
  const unifiedPagination = paginateRecords(unifiedActivity, unifiedPage, pageSize);

  return (
    <section aria-labelledby="activity-history-heading">
      <h2 id="activity-history-heading">Transactions &amp; Intents</h2>
      <label htmlFor="activity-history-search" style={{ display: "block", margin: "14px 0 8px" }}>
        Search activity
      </label>
      <input
        id="activity-history-search"
        type="search"
        maxLength={256}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search addresses, assets, IDs…"
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: "11px",
          borderRadius: "8px",
          border: "1px solid #475569",
          backgroundColor: "#0f172a",
          color: "white",
        }}
      />
      <div style={{ display: "flex", gap: "10px", marginTop: "12px", flexWrap: "wrap" }}>
        <label>
          Activity type
          <select aria-label="Activity type" value={activityType} onChange={(event) => setActivityType(event.target.value)} style={{ display: "block", marginTop: "4px", padding: "8px" }}>
            <option value="all">All activity</option>
            <option value="timeline">Unified timeline</option>
            <option value="transfers">Transfers</option>
            <option value="intents">Intents</option>
          </select>
        </label>
        <label>
          Activity status
          <select aria-label="Activity status" value={activityStatus} onChange={(event) => setActivityStatus(event.target.value)} style={{ display: "block", marginTop: "4px", padding: "8px" }}>
            <option value="all">All statuses ({activityStatusCounts.all})</option>
            {activityStatuses.map((status) => <option key={status} value={status}>{status} ({activityStatusCounts.byStatus[status]})</option>)}
            {activityStatusCounts.missing > 0 && <option value="__missing_status__">No status reported ({activityStatusCounts.missing})</option>}
          </select>
        </label>
        <label>
          Transfer direction
          <select aria-label="Transfer direction" value={activityDirection} onChange={(event) => setActivityDirection(event.target.value)} style={{ display: "block", marginTop: "4px", padding: "8px" }}>
            <option value="all">All directions</option>
            <option value="sent">Sent by this account</option>
            <option value="received">Received by this account</option>
          </select>
        </label>
        <label>
          Sort order
          <select aria-label="Activity sort order" value={activityOrder} onChange={(event) => setActivityOrder(event.target.value)} style={{ display: "block", marginTop: "4px", padding: "8px" }}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </label>
        <label>
          From date
          <input aria-label="Activity start date" type="date" value={startDate} max={endDate || undefined} onChange={(event) => setStartDate(event.target.value)} style={{ display: "block", marginTop: "4px", padding: "7px" }} />
        </label>
        <label>
          To date
          <input aria-label="Activity end date" type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} style={{ display: "block", marginTop: "4px", padding: "7px" }} />
        </label>
        <label>
          Page size
          <select aria-label="Activity page size" value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))} style={{ display: "block", marginTop: "4px", padding: "8px" }}>
            <option value={10}>10 per page</option>
            <option value={20}>20 per page</option>
            <option value={50}>50 per page</option>
          </select>
        </label>
      </div>
      {(startDate || endDate) && <button type="button" onClick={() => { setStartDate(""); setEndDate(""); }} style={{ marginTop: "8px" }}>Clear date range</button>}
      {hasActiveFilters && <button type="button" onClick={resetFilters} style={{ marginTop: "8px", marginLeft: "8px" }}>Clear all filters</button>}
      <button type="button" onClick={exportVisibleActivity} disabled={!visibleTransactions.length && !visibleIntents.length} style={{ marginTop: "10px" }}>
        Export all filtered activity (CSV)
      </button>
      {onRetry && <button type="button" onClick={onRetry}>Refresh activity</button>}
      {exportError && <p role="alert">{exportError}</p>}
      <p role="status" aria-live="polite">
        Matching {visibleTransactions.length} transfers and {visibleIntents.length} intents
      </p>
      {activityType === "timeline" && <>
        <h3 style={{ marginTop: "15px" }}>Unified timeline</h3>
        {transactionsError && (
          <div role="alert">
            <p>Transaction feed unavailable: {transactionsError}</p>
            {visibleTransactions.length > 0 && <p>Showing the last successfully loaded transfers.</p>}
            {onRetry && <button type="button" onClick={onRetry}>Retry activity loading</button>}
          </div>
        )}
        {intentsError && (
          <div role="alert">
            <p>Intent feed unavailable: {intentsError}</p>
            {visibleIntents.length > 0 && <p>Showing the last successfully loaded intents.</p>}
            {onRetry && <button type="button" onClick={onRetry}>Retry activity loading</button>}
          </div>
        )}
        {unifiedPagination.items.length > 0 ? (
          <ul aria-label="Unified activity" style={{ listStyle: "none", padding: 0 }}>
            {unifiedPagination.items.map((item, index) => <UnifiedActivityRow key={unifiedActivityKey(item, index)} item={item} index={index} />)}
          </ul>
        ) : (
          <p>No activity matches your filters.</p>
        )}
        <PaginationControls label="Activity" pageInfo={unifiedPagination} onPageChange={setUnifiedPage} />
      </>}
      {activityType !== "intents" && activityType !== "timeline" && <><h3 style={{ marginTop: "15px" }}>Sent/Received</h3>
      {transactionsError && (
        <div role="alert">
          <p>{transactionsError}</p>
          {visibleTransactions.length > 0 && <p>Showing the last successfully loaded transfers.</p>}
          {onRetry && <button type="button" onClick={onRetry}>Retry activity loading</button>}
        </div>
      )}
      {visibleTransactions.length > 0 ? (
        <ul aria-label="Transfers" style={{ listStyle: "none", padding: 0 }}>
          {transferPagination.items.map((transaction, index) => (
            <li
              key={transactionKey(transaction, index)}
              style={{
                backgroundColor: "#1e293b",
                padding: "12px",
                borderRadius: "10px",
                marginBottom: "10px",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <div>
                <span>{displayScalar(ownValue(transaction, "from"))} → {displayScalar(ownValue(transaction, "to"))}</span>
                {displayScalar(transaction.type, "") !== "" && <p style={{ margin: "4px 0 0", color: "#94a3b8", fontSize: "12px" }}>{displayScalar(transaction.type, "")}</p>}
                <CopyableIdentifier value={stableIdentifier(ownValue(transaction, "id"), ownValue(transaction, "hash"), ownValue(transaction, "tx_hash"))} label="Transaction ID" />
                {getActivityStatus(transaction) && <p style={{ margin: "4px 0 0", color: "#fbbf24", fontSize: "12px" }}>Status: {getActivityStatus(transaction)}</p>}
                {getActivityTimestamp(transaction) && (
                  <time dateTime={getActivityTimestamp(transaction)} style={{ display: "block", marginTop: "4px", color: "#94a3b8", fontSize: "12px" }}>
                    {formatTimestamp(getActivityTimestamp(transaction))}
                  </time>
                )}
              </div>
              <span>{displayScalar(ownValue(transaction, "amount"))} {displayScalar(ownValue(transaction, "token"), "")}</span>
            </li>
          ))}
        </ul>
      ) : !transactionsError ? (
        <p>{transactions.length ? "No transfers match your filters" : "No transactions yet"}</p>
      ) : null}
      {visibleTransactions.length > 0 && <PaginationControls label="Transfers" pageInfo={transferPagination} onPageChange={setTransferPage} />}
      </>}
      {activityType !== "transfers" && activityType !== "timeline" && <><h3 style={{ marginTop: "20px" }}>Intents</h3>
      {intentsError && (
        <div role="alert">
          <p>{intentsError}</p>
          {visibleIntents.length > 0 && <p>Showing the last successfully loaded intents.</p>}
          {onRetry && <button type="button" onClick={onRetry}>Retry activity loading</button>}
        </div>
      )}
      {visibleIntents.length > 0 ? (
        <ul aria-label="Intents" style={{ listStyle: "none", padding: 0 }}>
          {intentPagination.items.map((intent, index) => (
            <li
              key={intentKey(intent, index)}
              style={{
                backgroundColor: "#1e293b",
                padding: "12px",
                borderRadius: "10px",
                marginBottom: "10px",
                borderLeft: "4px solid #f59e0b",
              }}
            >
              <div>
                <p style={{ margin: 0 }}>{displayScalar(ownValue(intent, "maker"))} wants to swap {displayScalar(ownValue(intent, "amount"))} {displayScalar(ownValue(intent, "from_asset"))} → {displayScalar(ownValue(intent, "to_asset"))}</p>
                {getActivityStatus(intent) && <p style={{ margin: "4px 0 0", color: "#fbbf24", fontSize: "12px" }}>Status: {getActivityStatus(intent)}</p>}
                <CopyableIdentifier value={stableIdentifier(ownValue(intent, "id"), ownValue(intent, "intent_id"))} label="Intent ID" />
                {getActivityTimestamp(intent) && (
                  <time dateTime={getActivityTimestamp(intent)} style={{ display: "block", marginTop: "4px", color: "#94a3b8", fontSize: "12px" }}>
                    {formatTimestamp(getActivityTimestamp(intent))}
                  </time>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : !intentsError ? (
        <p>{intents.length ? "No intents match your filters" : "No intents yet"}</p>
      ) : null}
      {visibleIntents.length > 0 && <PaginationControls label="Intents" pageInfo={intentPagination} onPageChange={setIntentPage} />}
      </>}
    </section>
  );
}
