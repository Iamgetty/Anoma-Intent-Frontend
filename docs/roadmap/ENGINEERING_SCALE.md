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

## Current foundation baseline

- Intent normalization and validation.
- Deterministic client lifecycle rules.
- In-memory event replay protection.
- Shared HTTP API client and wallet integration.
- Wallet transfer/swap input validation.
- Asset catalog and explicit unpriced portfolio valuation.
- Wallet screen integration tests in progress.

The 1M LOC / 1,000 merged PR target is not complete. The current repository is at an early foundation stage; the ledger must be updated from measured Git data rather than estimated.
