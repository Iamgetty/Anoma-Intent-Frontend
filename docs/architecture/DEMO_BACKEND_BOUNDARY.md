# Demo backend and wallet presentation

## Current connected backend behavior

The currently inspected `Iamgetty/Anoma-Intent-Backend` server seeds Alice and Bob with hard-coded token balances and keeps users, transactions and intents in an in-memory object. Its faucet endpoint increments those demo balances. The send endpoint mutates that in-memory state. These operations are not chain transactions and do not represent assets held in a wallet.

The backend's prices endpoint fetches market quotes, but a real market quote does not make a simulated account balance real.

## Frontend presentation requirements

Until the backend is replaced by a qualified account/chain integration:

- Show a persistent demo-mode notice.
- Describe faucet actions as requesting demo funds, not depositing assets.
- Describe the selected Alice/Bob value as an account ID, not a wallet address.
- Do not describe the backend's in-memory transfer or intent record as a settled chain transaction.
- Do not imply that price data proves holdings, liquidity or executable quotes.

## Promotion to a live wallet

A live-mode presentation requires a separately verified backend with authenticated principals, real account/address resolution, network and asset identity, secure signing, transaction submission, chain confirmation, settlement/finality evidence, durable storage and monitoring. Merely changing the frontend environment variable or hiding the demo notice is not qualification.
