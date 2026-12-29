# Current backend API contract

This document records the legacy demo endpoint shapes previously implemented by `Iamgetty/Anoma-Intent-Backend` `server.js`. It is an observed integration snapshot, not a versioned production API specification or an approved live integration contract. The frontend must not use this legacy backend as a production fallback.

Base URL: the configured API root, followed by the paths below.

## Read endpoints

### GET `/balance?user={accountId}`

Success:

```json
{
  "user": "alice",
  "balances": {
    "ETH": 100,
    "BTC": 0.5
  }
}
```

The backend currently recognizes the demo account IDs `alice` and `bob`.

### GET `/txs`

Returns an array of transfer records. The current server appends records containing `from`, `to`, `token`, `amount`, `time` and `type`.

### GET `/intents`

Returns an array of intent records. The current server appends records containing `maker`, `action`, `amount`, `from_asset`, `to_asset`, `status` and `time`. The initial status is `pending`.

### GET `/prices`

Returns the CoinGecko simple-price response for BTC, ETH, BNB, SOL, TRX, USDT and USDC, denominated in USD. The current response does not include a quote timestamp or provenance metadata beyond the upstream provider.

### GET `/faucet?user={accountId}`

Returns the balance response shape after incrementing the in-memory demo balances. This is a demo faucet, not a deposit or on-chain transfer.

## State-changing endpoints

### POST `/send`

Request:

```json
{
  "from": "alice",
  "to": "bob",
  "token": "ETH",
  "amount": 1
}
```

Success:

```json
{
  "tx": {
    "from": "alice",
    "to": "bob",
    "token": "ETH",
    "amount": 1,
    "time": "2026-12-22T12:00:00.000Z",
    "type": "send"
  },
  "senderBalance": {
    "balances": {
      "ETH": 99
    }
  }
}
```

The timestamp above is illustrative schema documentation, not a real transaction. The current server mutates in-memory balances and appends an in-memory record. It does not submit a chain transaction.

### POST `/intent`

Request:

```json
{
  "maker": "alice",
  "action": "swap",
  "amount": 1,
  "from_asset": "ETH",
  "to_asset": "XAN"
}
```

Success:

```json
{
  "intent": {
    "maker": "alice",
    "action": "swap",
    "amount": 1,
    "from_asset": "ETH",
    "to_asset": "XAN",
    "status": "pending",
    "time": "2026-12-22T12:00:00.000Z"
  }
}
```

The timestamp above is illustrative. The current endpoint records a pending intent; it does not produce a solver quote, execute a swap or settle assets.

## Error envelope

The current server generally returns an HTTP 4xx or 5xx response with:

```json
{ "error": "Human-readable error" }
```

The frontend API client converts non-2xx responses into `ApiError`. Runtime response guards validate successful response shapes.

## Known integration limitations

- The backend stores demo users, balances, transfers and intents in process memory. Restarting the process loses state.
- The server has no authenticated principal/session or per-user authorization.
- The account selector values are demo IDs, not wallet addresses.
- The faucet is not a deposit rail.
- The transfer endpoint is an in-memory ledger mutation, not chain submission.
- The intent endpoint only stores a pending record; solver discovery, quote generation, liquidity matching, and execution are not implemented in this server route. The frontend must describe a successful response as intent recording only, never as a quote or swap.
- Market prices have no timestamp, expiry, signed provenance or executable-liquidity guarantee.
- The current CORS configuration allows one hard-coded frontend origin.

Do not promote the frontend to a live-wallet presentation until these backend capabilities are replaced and independently qualified.
