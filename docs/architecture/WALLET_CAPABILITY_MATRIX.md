# Wallet capability and execution matrix

This matrix describes the functionality currently implemented in the frontend. It is not a claim that every asset or network in the broader Anoma roadmap is already integrated.

| Wallet family | Connection | Balance source | Submission | Confirmation evidence |
|---|---|---|---|---|
| EVM | Injected EIP-1193 provider | Selected provider/network | Native coin transaction approved by wallet | Receipt queried on the original chain; receipt hash checked |
| Solana | Injected Solana provider | Configured Solana JSON-RPC, confirmed commitment | Native SOL transfer signed and submitted by wallet | Signature status queried from RPC; absent status remains pending |
| Bitcoin | Unisat-compatible injected provider | Wallet-reported confirmed/unconfirmed satoshis | BTC payment approved by wallet | User-triggered mempool.space status lookup on mainnet/testnet; signet/regtest are unsupported |

## Boundaries

- No seed phrase or private key is requested or stored by the frontend.
- No wallet action is represented as successful before the connected wallet returns a valid transaction identifier.
- A transaction identifier is not itself proof of confirmation.
- EVM support covers native coin transfers on the chain IDs in `src/wallet/evm/chains.js`; ERC-20 and smart-contract interactions are not included.
- Solana support covers native SOL only on mainnet-beta, devnet and testnet. SPL tokens and program interactions are not included.
- Bitcoin support depends on an Unisat-compatible provider. The frontend does not construct or broadcast raw Bitcoin transactions.
- The Bitcoin wallet response supplies the transaction ID; independent confirmation tracking is not currently implemented in the frontend.
- Backend ledger, demo faucet, simulated transfer and pending-only intent routes are not a source of truth for wallet balances or on-chain settlement.

## Production qualification still required

The application code can submit wallet-approved native transfers, but launch qualification must separately validate each provider, network, RPC reliability, fee handling, wallet event lifecycle, explorer links, and transaction confirmation behavior against real test accounts. Do not advertise token transfers, swaps, intents, solver execution or universal chain support until those capabilities are implemented and verified.
