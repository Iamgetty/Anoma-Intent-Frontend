# Anoma Intent Wallet — Multi-Chain Frontend

A non-custodial React interface for connecting injected EVM, Solana and Bitcoin wallets, reading native balances, submitting native-asset transfers with wallet approval, and reviewing transaction status.

## Current application capabilities

- Connects to standard EIP-1193 wallets, with injected fallbacks for Phantom and Coinbase; supports Solana wallets through Phantom, Solflare, Backpack and the generic `window.solana` provider; and connects to an Unisat-compatible Bitcoin wallet through `window.unisat`.
- Reads the selected EVM account's native balance, the connected Solana account's SOL balance through Solana RPC, and the Bitcoin account's confirmed/unconfirmed satoshi balance.
- Supports native-asset transfers only: EVM native coins, SOL and BTC. The wallet presents the transaction and network fee for user approval.
- Displays submitted EVM transaction hashes and Bitcoin transaction IDs.
- Checks EVM transaction receipts on the transaction's original network and verifies that the receipt hash matches the submitted hash.
- Checks Solana signature status through the selected RPC connection before reporting confirmation; missing status remains pending.
- Does not claim Bitcoin confirmation from the transaction ID alone; mainnet and testnet status can be checked on demand through the public mempool.space API.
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

## Solana wallet support

- Uses an injected Solana wallet through `window.solana` and delegates signing/submission to `signAndSendTransaction`.
- Reads SOL balances through Solana JSON-RPC with confirmed commitment.
- Supports mainnet-beta, devnet and testnet RPC endpoints; environment variables can override the default endpoints.
- Sends native SOL only, with exact decimal-to-lamport conversion and recipient public-key validation.
- Does not request or store private keys. The wallet signs and submits each transfer.
- A returned signature is not treated as confirmation; the app queries signature status and keeps missing status pending.

## Bitcoin wallet support

- Uses an Unisat-compatible injected provider at `window.unisat`.
- Supports `mainnet`, `testnet` / `testnet4`, `signet` and `regtest` network identifiers returned by the wallet.
- Checks Bitcoin address format and network prefixes before reading balances or sending. Bech32/Bech32m checksums are verified client-side; Base58 addresses receive format/prefix checks, with the wallet provider remaining the final validation authority.
- Parses BTC amounts to satoshis with up to 8 decimal places and checks the Bitcoin supply/satoshi bounds.
- Displays confirmed and unconfirmed balances separately.
- The wallet approves each payment. The app displays the returned transaction ID and can check mainnet/testnet confirmation status on demand through mempool.space. Signet and regtest status lookup are not currently supported.
- Explorer links are provided for Bitcoin mainnet and testnet; signet and regtest do not currently have an explorer link in the UI.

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

Create React App serves the development application at `http://localhost:3000`. The app does not require a backend API URL for its native EVM, Solana or Bitcoin wallet flows. The separate backend currently provides health and read-only market-price endpoints only; it is not a source of wallet balances, transaction history or intent execution.

## Quality gates

```bash
npm test -- --watchAll=false
npm run build
```

CI exercises Node.js 18, 20 and 22. Every behavior change should include focused tests.

## Repository map

- `src/App.js` — application entry point.
- `src/components/EvmWalletPanel.js` — EVM wallet connection, native balance, transfer form and transaction status UI.
- `src/components/BitcoinWalletPanel.js` — Bitcoin wallet connection, BTC balance, send form and confirmation lookup.
- `src/components/SolanaWalletPanel.js` — Solana wallet connection, SOL balance and native transfer form.
- `src/hooks/` — provider lifecycle, account state, balance refresh and transaction request guards for each wallet family.
- `src/wallet/evm/` — EVM chain registry and EIP-1193 validation/submission adapter.
- `src/wallet/solana/` — Solana RPC configuration and wallet adapter.
- `src/wallet/bitcoin/` — Bitcoin address/amount validation, provider adapter and confirmation lookup.

## Security and execution boundaries

- Private keys and seed phrases remain in the wallet provider; the application does not request them.
- A transfer is submitted only through the connected wallet provider. Nothing is sent until the user approves the request in the wallet.
- Always verify the recipient, amount, selected network and fee in the wallet confirmation screen.
- The connected wallet provider is the source for account, chain, balance and receipt data. Provider responses are treated as untrusted and validated before use.
- Transaction confirmation is user-triggered; the application does not claim a transaction is confirmed merely because a hash was returned.
- Receipt checks are bound to the original chain and transaction hash.
- The current application supports native-asset transfers only: EVM native coins, SOL and BTC. ERC-20 transfers, NFTs, swaps, solver execution, intent creation and backend account authentication are not part of the current UI.
- This frontend is not a custody service, exchange, or substitute for reviewing transaction details before signing.
