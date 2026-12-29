# Frontend wallet architecture

## Purpose

The frontend is a non-custodial multi-chain wallet interface. Wallet providers own keys and approve signing. The app reads balances and transaction state from the relevant chain/provider interfaces; it does not maintain a simulated account ledger.

## Active application flow

```text
React wallet-family navigation
  ├── EVM panel
  │    └── EIP-1193 provider
  │         ├── account and chain events
  │         ├── native balance reads
  │         ├── wallet-approved transaction submission
  │         └── transaction receipt lookup
  ├── Solana panel
  │    └── injected Solana wallet + configured RPC connection
  │         ├── account and network events
  │         ├── SOL balance reads
  │         ├── wallet-signed transfer submission
  │         └── signature status lookup
  └── Bitcoin panel
       └── Unisat-compatible wallet provider
            ├── account and network events
            ├── confirmed/unconfirmed balance reads
            └── wallet-approved BTC payment submission
```

## Layer boundaries

### Presentation

`src/App.js` owns wallet-family navigation. Components in `src/components/` render the selected chain-family workflow. Screens do not invent account identities or balance data.

### Wallet lifecycle hooks

`src/hooks/` coordinates provider connection, account/network changes, refresh state, submission state and confirmation state. It must invalidate stale asynchronous reads when the account or network changes.

### Chain/provider adapters

`src/wallet/` contains chain-specific validation and provider operations:

- EVM chain registry and EIP-1193 methods.
- Solana base58 validation, exact lamport conversion, RPC reads and wallet signing.
- Bitcoin address/network validation, exact satoshi conversion and wallet payment methods.

Adapters do not persist private keys. All state-changing operations must be delegated to a wallet provider that requests user approval.

## Data and confirmation authority

| Data | Source of truth | UI rule |
|---|---|---|
| Account address | Connected wallet provider | Display only after explicit authorization |
| Selected network | Wallet provider and validated chain registry | Revalidate on provider network events |
| Native balance | Chain RPC or wallet provider | Display exact base-unit conversion |
| EVM transfer | EIP-1193 provider | Submitted until receipt status is successful |
| Solana transfer | Solana wallet + RPC | Submitted/pending until signature status is confirmed/finalized |
| Bitcoin payment | Bitcoin wallet provider | Display txid as submitted; do not infer confirmation |
| Intent/solver execution | Not integrated in this wallet surface | Do not display as live |

## Request and race behavior

- Read requests are scoped to the account and network that initiated them.
- Account/network changes invalidate stale balance responses.
- Wallet signing is never retried automatically.
- A returned transaction hash or signature is not equivalent to confirmation.
- Missing receipt/status data remains pending or unknown.
- Exact integer arithmetic is required for token base units; floating-point arithmetic must not be used for transaction amounts.

## RPC configuration

Solana RPC URLs may be configured through the documented `REACT_APP_SOLANA_*_RPC_URL` environment variables. Public environment variables are bundled into the client; never embed secret credentials. EVM RPC access is delegated to the connected wallet provider.

## Explicitly out of scope for this wallet surface

The legacy intent lifecycle, in-memory demo portfolio, fake funding faucet, simulated transfers and pending-only intent creation have been removed from the active app. Solver discovery, executable quotes, token-contract portfolio indexing, cross-chain routing and settlement reconciliation require separate live services and must not be represented as implemented until they are integrated and verified.
