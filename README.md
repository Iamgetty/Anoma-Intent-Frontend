# Anoma Intent Wallet — EVM Frontend

A non-custodial React interface for connecting an injected EIP-1193 wallet, reading native-asset balances, submitting native transfers with wallet approval, and checking transaction receipts.

## Current application capabilities

- Connects to an injected EVM wallet through `window.ethereum`.
- Reads the selected account's native balance from the connected network.
- Supports native-asset transfers only; the wallet presents the transaction and network fee for user approval.
- Displays the submitted transaction hash and its originating network.
- Checks transaction receipts on the transaction's original network and verifies that the receipt hash matches the submitted hash.
- Handles account changes, network changes, unsupported networks and app-level disconnects.
- Never asks for or stores a seed phrase or private key.

## Supported networks

The frontend's current registry is defined in `src/wallet/evm/chains.js`.

| Network | Chain ID | Native asset |
|---|---:|---|
| Ethereum | 1 | ETH |
| BNB Chain | 56 | BNB |
| Polygon | 137 | POL |
| Arbitrum One | 42161 | ETH |
| Optimism | 10 | ETH |
| Base | 8453 | ETH |
| Avalanche C-Chain | 43114 | AVAX |
| Gnosis | 100 | xDAI |
| Linea | 59144 | ETH |
| zkSync Era | 324 | ETH |
| Scroll | 534352 | ETH |
| Mantle | 5000 | MNT |

The application uses the native currency decimals from the chain registry. It does not currently send ERC-20 tokens or interact with smart contracts.

## Local development

Requirements:
- Node.js 20 or later recommended.
- npm.
- A browser with an injected EIP-1193 wallet for wallet functionality.

Run:

```bash
npm ci
npm start
```

Create React App serves the development application at `http://localhost:3000`. The app does not require a backend API URL for its current EVM wallet flow.

## Quality gates

```bash
npm test -- --watchAll=false
npm run build
```

CI exercises Node.js 18, 20 and 22. Every behavior change should include focused tests.

## Repository map

- `src/App.js` — application entry point.
- `src/components/EvmWalletPanel.js` — wallet connection, native balance, transfer form and transaction status UI.
- `src/hooks/useEvmWallet.js` — React state and EIP-1193 provider lifecycle.
- `src/wallet/evm/chains.js` — supported chain registry.
- `src/wallet/evm/provider.js` — address, amount, balance, transaction and receipt validation.
- `src/domain/` — reusable validation, activity, portfolio and CSV domain utilities.

## Security and execution boundaries

- Private keys and seed phrases remain in the wallet provider; the application does not request them.
- A transfer is submitted only through the connected wallet provider. Nothing is sent until the user approves the request in the wallet.
- Always verify the recipient, amount, selected network and fee in the wallet confirmation screen.
- The connected wallet provider is the source for account, chain, balance and receipt data. Provider responses are treated as untrusted and validated before use.
- Transaction confirmation is user-triggered; the application does not claim a transaction is confirmed merely because a hash was returned.
- Receipt checks are bound to the original chain and transaction hash.
- The current application supports native-asset transfers only. ERC-20 transfers, NFTs, swaps, solver execution, intent creation and backend account authentication are not part of the current UI.
- This frontend is not a custody service, exchange, or substitute for reviewing transaction details before signing.
