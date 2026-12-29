# Anoma Intent Wallet — Frontend

A non-custodial, multi-chain wallet interface built with React. The active application connects directly to user-controlled wallet providers; it does not use the legacy in-memory demo ledger.

## Live wallet capabilities

| Network family | Wallet provider | Live capabilities |
|---|---|---|
| EVM | EIP-1193 injected wallets | Connect account, switch among supported EVM networks, read native balance, submit native transfers, inspect transaction receipts |
| Solana | Phantom-compatible injected wallet | Connect account, read SOL balance, submit native SOL transfers, inspect signature status |
| Bitcoin | Unisat-compatible injected wallet | Connect account, read confirmed/unconfirmed balances, submit BTC payments |

### Supported EVM networks

Ethereum, BNB Chain, Polygon, Arbitrum One, Optimism, Base, Avalanche C-Chain, Gnosis, Linea, zkSync Era, Scroll and Mantle.

### Solana networks

Mainnet-beta, devnet and testnet. The application uses official public RPC endpoints by default and supports network-specific RPC overrides.

### Bitcoin networks

Mainnet, testnet, signet and regtest address/network validation. Explorer links are provided for mainnet and testnet transactions.

## Security boundaries

- Private keys and seed phrases stay inside the user's wallet provider. The frontend never requests or stores them.
- Transactions are submitted only after the wallet provider requests user approval.
- EVM confirmation is shown only after a successful transaction receipt.
- Solana confirmation is shown only after RPC signature status reports confirmed or finalized.
- Bitcoin transaction IDs are labelled submitted; this UI does not infer confirmation from a returned txid.
- Balances are read from the connected wallet/RPC network, not sample accounts or hard-coded values.
- A wallet provider's network, address and response data are treated as untrusted input.

## Requirements

- Node.js 18 or later.
- npm.
- A supported browser wallet provider for the network being used.

## Local development

```bash
npm ci
npm start
```

Create React App serves the development UI at `http://localhost:3000`.

## Solana RPC configuration

Optional environment variables:

- `REACT_APP_SOLANA_MAINNET_RPC_URL`
- `REACT_APP_SOLANA_DEVNET_RPC_URL`
- `REACT_APP_SOLANA_TESTNET_RPC_URL`
- `REACT_APP_SOLANA_RPC_URL` (mainnet compatibility fallback)

When an override is absent, the application uses the corresponding official public Solana RPC endpoint. Create React App embeds these values in the browser bundle. Do not place private credentials or secret API keys in public environment variables; use public, restricted RPC credentials only.

## Backend status

The wallet UI no longer calls the old `/balance`, `/txs`, `/intents`, `/faucet`, `/send` or `/intent` demo endpoints. The backend now returns explicit `410 CAPABILITY_NOT_AVAILABLE` responses for those legacy ledger operations. See [the backend boundary](docs/architecture/CURRENT_BACKEND_API.md).

Intent marketplace, solver discovery, quote generation and settlement orchestration are not presented as live features in this wallet surface.

## Quality gates

```bash
npm test -- --watchAll=false
npm run build
```

CI exercises Node.js 18, 20 and 22. Wallet-provider and RPC behavior should be covered with tests before integration changes are merged.

## Repository map

- `src/App.js` — EVM, Solana and Bitcoin wallet-family navigation.
- `src/components/` — active wallet screens.
- `src/hooks/` — wallet connection and transaction lifecycle state.
- `src/wallet/` — chain registries, provider adapters and RPC helpers.
- `docs/architecture/` — wallet and backend trust boundaries.

## Engineering principles

1. Never fabricate balances, prices, wallet identities, transaction history or settlement.
2. Use exact integer arithmetic for token base units.
3. Treat provider and RPC responses as untrusted input.
4. Keep signing inside the user's wallet.
5. Do not label a transaction confirmed without chain evidence.
6. Keep RPC credentials out of browser bundles.
7. Merge only after relevant Node-version tests and production builds pass.
8. Do not perform production deployment without explicit approval.
