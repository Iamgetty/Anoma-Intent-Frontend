# Engineering milestone plan

## Measurement policy

The long-term program target is 20 million meaningful lines of code and 20,000 merged pull requests, organized into 20 milestones. The first milestone target is 1 million meaningful LOC and 1,000 merged PRs.

These are scale targets, not permission to generate filler. Count authored, maintained source code only. Exclude vendored dependencies, generated bundles, lockfiles, minified output, snapshots, fixtures and duplicated code. Track repository LOC and merged PRs separately. A PR counts only after merge; opened PRs are reported separately.

## Milestone 1 — Core platform foundation

**Target:** 1 million meaningful LOC and 1,000 merged PRs.

**Engineering workstreams**

1. Application architecture and modularization.
2. API client, request lifecycle and schema validation.
3. Identity, session and authorization integration.
4. Wallet account and portfolio state.
5. Network and asset registry.
6. Intent authoring, validation and lifecycle.
7. Solver discovery and quote presentation.
8. Execution tracking and settlement reconciliation.
9. Security, privacy and threat modeling.
10. Accessibility, localization and responsive behavior.
11. Unit, integration, contract, end-to-end and property testing.
12. Observability, performance and release engineering.

**Acceptance principles**

- Every user-visible value has a real source or is explicitly marked unavailable.
- Every write operation has a documented request contract and safe unknown-outcome handling.
- Client validation is duplicated by authoritative backend validation.
- Settlement is shown only after independent verification.
- Tests cover invalid inputs, errors, retries, stale responses and race conditions.
- Production deployment is not inferred from preview checks.

## Delivery cadence

Use small vertical slices. Each pull request should deliver a cohesive behavior, test or architecture improvement. Merge only after relevant CI and deployment checks succeed. Maintain a running ledger of merged PRs, open PRs, source LOC, tests and known integration contracts.

## Current foundation baseline — 2026-12-29

- Active multi-chain wallet navigation for EVM, Solana and Bitcoin.
- EIP-1193 adapter for 12 named EVM networks, native balance reads, wallet-approved native transfers and receipt verification.
- Solana wallet adapter and RPC-backed UI for mainnet-beta, devnet and testnet, exact lamport arithmetic, wallet-signed SOL transfers and signature-status verification.
- Bitcoin wallet adapter for mainnet/testnet/signet/regtest, address/network validation, exact satoshi arithmetic, wallet-approved BTC payments and confirmed/unconfirmed balance reads.
- Account and network event handling with stale-read invalidation.
- Private keys and seed phrases remain inside wallet providers.
- Legacy in-memory demo balances, faucet, transfer, transaction-history and pending-only intent endpoints disabled with explicit 410 capability responses.
- Legacy demo UI, fake account selector, simulated transfer forms and unused API/domain modules removed.
- No live intent marketplace, solver discovery, executable quote, cross-chain routing or settlement orchestration is claimed by the current wallet surface.

The multi-chain wallet is a real provider-integrated application surface, not a demo ledger. Remaining product work must be implemented as independently tested live capabilities; do not restore simulated data to fill missing integrations.

## Measured repository snapshot — 2026-12-22

Measured from the default branch Git tree after PR #44 merged:

| Metric | Measured value | Scope |
|---|---:|---|
| Production JavaScript/JSX | 1,492 nonblank LOC | 18 files under `src/`, excluding tests |
| JavaScript tests | 1,273 nonblank LOC | 20 test files under `src/` |
| Combined maintained JS/JSX | 2,765 nonblank LOC | 38 source and test files |
| Total merged pull requests | 37 | Entire repository, GitHub PR state |
| Open pull requests | 0 | Entire repository, GitHub PR state |

The LOC snapshot counts nonblank lines in authored JavaScript/JSX files under `src/`. It excludes documentation, workflows, package manifests, lockfiles, generated output, dependencies and binary assets. Production code and tests are reported separately; do not add test LOC to the production-code progress numerator. Re-run the measurement after each milestone batch because these values are a dated snapshot.

**Milestone 1 progress at this snapshot:** 1,492 / 1,000,000 production LOC and 37 / 1,000 merged PRs. This is an early foundation baseline, not a completed milestone.
