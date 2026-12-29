# Frontend system architecture

## Purpose and scope

The active application is a non-custodial multi-chain wallet frontend. It connects to user-controlled EVM, Solana and Bitcoin wallet providers, reads network balances, submits native-asset transactions only after wallet approval, and displays transaction status.

The frontend does not currently provide account authentication, a hosted wallet ledger, portfolio history, intent creation, solver discovery, swaps, token transfers or settlement orchestration.

## Runtime architecture

```text
React application (src/App.js)
  ├── EVM wallet panel
  │     └── EIP-1193 provider adapter
  ├── Solana wallet panel
  │     └── Solana wallet provider + JSON-RPC
  └── Bitcoin wallet panel
        └── Unisat-compatible provider

Optional backend:
  GET /api/health
  GET /api/prices
```

### Presentation layer

- `src/App.js` owns wallet-family navigation.
- Wallet panels render connection state, verified balances, native transfer forms and transaction status.
- Panels do not fabricate balances, transaction history, quotes or settlement state.

### Wallet and chain adapters

- `src/hooks/useEvmWallet.js`, `useSolanaWallet.js` and `useBitcoinWallet.js` own provider lifecycle and request state.
- `src/wallet/evm/` validates EIP-1193 account, chain, amount, balance, transaction and receipt data.
- `src/wallet/solana/` configures the selected cluster and submits wallet-approved native SOL transfers.
- `src/wallet/bitcoin/` validates network/address/amount data and submits wallet-approved BTC payments.
- Private keys and seed phrases remain inside the wallet provider.

### Backend boundary

The current backend is not the source of truth for wallet balances or settlement. Its only active data endpoints are:

- `GET /api/health`
- `GET /api/prices`

Legacy balance, faucet, transaction-history, send and intent routes return HTTP 410. The frontend must not call them as fallbacks or treat market prices as executable quotes.

## Data authority

| Data | Authority | Frontend responsibility |
|---|---|---|
| Account and permissions | Connected wallet provider | Display the authorized public account |
| EVM native balance | Selected EVM RPC/provider | Validate chain and account before display |
| SOL balance | Selected Solana JSON-RPC endpoint | Require a verified balance before sending |
| BTC balance | Connected Bitcoin wallet provider | Display confirmed and unconfirmed satoshis separately |
| EVM transaction status | Original EVM chain receipt | Verify the receipt identifies the submitted hash |
| Solana transaction status | Selected Solana RPC endpoint | Keep missing status pending; surface execution errors |
| Bitcoin transaction status | mempool.space read-only API on mainnet/testnet | Never equate a returned txid with confirmation |
| Market prices | CoinGecko via optional backend | Treat as indicative data, not an executable quote |
| Intent/solver/settlement | Not implemented in the current application | Do not show simulated or pending-only records |

## Request and race behavior

- Read requests may be refreshed and cancelled by the UI.
- Wallet writes are never automatically retried.
- A wallet approval prompt can outlive a component or connection. Request-generation guards prevent late responses from a disconnected session from replacing the current wallet state.
- A returned hash/signature/txid proves only that the wallet provider returned an identifier; confirmation is checked separately.
- A timeout or lost connection during signing is an unknown outcome. The user must reconcile against the wallet/network before retrying.

## Current capability boundaries

- EVM: native coin transfers on the chain IDs listed in `src/wallet/evm/chains.js`; no ERC-20 or contract interactions.
- Solana: native SOL transfers on mainnet-beta, devnet and testnet; no SPL token or program interactions.
- Bitcoin: wallet-provider BTC payments; in-app confirmation lookup is currently available on mainnet/testnet only.
- No hosted account session, backend ledger, intent lifecycle, solver, swap, quote, liquidity routing or settlement orchestration is implemented.

Any future intent or solver workflow must be introduced with a versioned authenticated API, durable state, idempotency, quote provenance, authorization, and independently verifiable chain evidence. Do not reintroduce demo ledger records or pending-only intent rows.
