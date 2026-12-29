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

Each work session targets at least 100 merged pull requests. Count only PRs that actually merge; open, closed-unmerged and draft PRs do not count. Use small vertical slices, but each PR must deliver a cohesive behavior, test or architecture improvement. Merge only after relevant CI checks succeed. Maintain a running ledger of merged PRs, open PRs, source LOC, tests and known integration contracts.

## Current foundation baseline

- Non-custodial injected EVM, Solana and Bitcoin wallet connections.
- EVM chain registry with account/network validation, exact native-amount arithmetic and transaction receipt verification.
- Native SOL balance and transfer flow through Solana wallet approval and cluster-specific JSON-RPC.
- Bitcoin balance and payment flow through an Unisat-compatible wallet provider, with network/address/amount validation.
- User-triggered Bitcoin mainnet/testnet confirmation lookup through a read-only explorer API.
- Request-generation guards against late connection, send and transaction-status responses after wallet-session changes.
- Backend health and validated market-price endpoints; legacy demo ledger, faucet, send and intent routes return HTTP 410.
- Cross-version Node.js CI coverage for the maintained frontend test suite.

**Not implemented:** authenticated backend accounts, durable wallet ledger, ERC-20/SPL token transfers, NFTs, swaps, intent creation, solver discovery, executable quotes, liquidity routing or backend settlement verification. These must not be represented as live capabilities until implemented and independently tested.

## Historical measured repository snapshot — 2026-12-22

This snapshot predates the live-wallet refocus and is retained only as historical context. It is not a current progress measurement; remeasure the default branch before using LOC or PR totals as current status.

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
