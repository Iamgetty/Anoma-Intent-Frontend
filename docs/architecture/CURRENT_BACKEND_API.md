# Current backend API contract

This document reflects `Iamgetty/Anoma-Intent-Backend` after the demo-ledger shutdown and market-price hardening. The backend is a read-only support API; it is not the wallet's balance, transaction or intent authority.

Base URL: the configured backend origin, followed by the paths below.

## Active endpoints

### GET `/api/health`

Returns service status and explicit capability flags.

- `marketPrices`: true
- `walletBalances`: false
- `transactionSubmission`: false
- `transactionHistory`: false
- `intentExecution`: false
- `demoLedger`: false

The `env` field reports `NODE_ENV` or `dev`. This is operational metadata, not user identity or authorization.

### GET `/api/prices`

Returns CoinGecko simple-price data in USD for:

- bitcoin
- ethereum
- binancecoin
- solana
- tron
- tether
- usd-coin

Every required quote must be a finite positive number. Invalid or incomplete upstream payloads return HTTP 502. Provider timeouts return HTTP 504. Upstream response details are not exposed.

Validated responses are cached in-process for 15 seconds, concurrent cache misses share one upstream request, and the response advertises a 15-second browser cache policy. The payload does not contain a signed quote, executable liquidity, a quote expiry or a settlement guarantee.

## Explicitly disabled legacy endpoints

The following legacy simulated routes return HTTP 410 with `code: "CAPABILITY_NOT_AVAILABLE"` and a message confirming that no funds or transactions were changed:

- `GET /api/balance`
- `GET /api/txs`
- `GET /api/intents`
- `GET /api/faucet`
- `POST /api/send`
- `POST /api/intent`

These routes must not be restored as fake wallet, transfer, intent or settlement implementations.

## CORS and request handling

- `CORS_ALLOWED_ORIGINS` is a comma-separated exact origin allowlist.
- The default allowed origin is `https://anoma-intent-wallet.vercel.app`.
- CORS methods are limited to GET, HEAD and OPTIONS; credentials are disabled.
- Malformed JSON returns HTTP 400.
- Disallowed browser origins return HTTP 403.

## Integration boundary

The current frontend submits native transactions directly through the user's connected EVM, Solana or Bitcoin wallet provider. It does not call this backend to debit balances or claim settlement.

No authenticated user session, durable wallet ledger, transaction indexer, intent API, solver, quote service, liquidity matching or settlement verifier is currently implemented by this backend. Do not describe a market-price response as an executable quote, or a wallet transaction identifier as backend-confirmed settlement.
