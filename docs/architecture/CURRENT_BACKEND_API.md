# Backend API boundary — current state

The frontend wallet no longer depends on the legacy in-memory ledger API.

## Disabled legacy operations

The backend `Iamgetty/Anoma-Intent-Backend` explicitly returns HTTP `410` with code `CAPABILITY_NOT_AVAILABLE` for the following routes:

| Method | Route | Current behavior |
|---|---|---|
| GET | `/api/balance` | Disabled; no sample or simulated balance |
| GET | `/api/txs` | Disabled; no in-memory transaction history |
| GET | `/api/intents` | Disabled; no demo intent records |
| GET | `/api/faucet` | Disabled; no fake funding |
| POST | `/api/send` | Disabled; no simulated transfer |
| POST | `/api/intent` | Disabled; no pending-only intent creation |

The disabled response explains that no funds or transactions were changed. The frontend must not retry these operations or reinterpret the response as a successful transaction.

## Retained read operations

- `GET /api/health` reports service status and explicit capability flags. Wallet balances, transaction submission, transaction history, intent execution and the demo ledger are reported unavailable.
- `GET /api/prices` retrieves upstream market-price data. The current wallet UI does not use this endpoint for balances or transaction execution.

## Active wallet data path

The active frontend reads wallet state from user-authorized provider connections:

- EVM: EIP-1193 provider RPC methods.
- Solana: configured Solana JSON-RPC endpoint plus a connected wallet provider.
- Bitcoin: connected Unisat-compatible wallet provider.

The backend is not an authority for these wallet balances or transaction confirmations in the current client.

## Production boundary

This document is not a versioned API specification. Do not reintroduce the old demo routes as a production wallet API. Any future server-side intent, solver, quote, indexing or reconciliation service needs an independently reviewed, versioned contract with authenticated principals, server-enforced authorization, durable state, idempotency and verifiable chain evidence.
