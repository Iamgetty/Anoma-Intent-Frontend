# Engineering Scale Roadmap

The long-range ambition is 20,000 meaningful merged pull requests and 15–20 million lines of maintainable code across a mature Anoma software ecosystem. These are aspirational scale targets, not permission to manufacture changes or compromise quality.

## Workstream portfolio

| Workstream | Scope |
| --- | --- |
| Client experience | Wallet, intent authoring, activity, accessibility, localization |
| Intent protocol | Schemas, lifecycle, constraints, validation, versioning |
| Solver ecosystem | Discovery, bidding, scoring, simulation, reputation |
| Execution | Chain adapters, transaction preparation, receipts, reconciliation |
| Interoperability | Network registry, bridges, message verification, risk controls |
| Security | Threat models, permissions, key boundaries, audit evidence |
| Developer platform | SDKs, API docs, examples, test harnesses |
| Data & observability | Indexing contracts, telemetry, tracing, operational dashboards |
| Governance | Policy configuration, change control, transparent audit history |
| Reliability | CI, release automation, chaos testing, disaster recovery |

## PR quality policy

A pull request should deliver a coherent capability, defect fix, test suite, migration, documentation unit or operational improvement. Each PR must have:

- A bounded purpose and clear acceptance criteria.
- Tests appropriate to the risk.
- No unrelated generated churn.
- Security and compatibility review where applicable.
- CI evidence before merge.
- A traceable link to its workstream.

## Metrics

Track merged PRs, additions/deletions, non-generated source LOC, test LOC, documentation LOC, modules, test coverage, dependency health and release quality separately. LOC must be measured from repository content, excluding vendored dependencies, lockfiles, build output and generated artifacts.

## First milestone

Establish clean domain boundaries and validation tests without changing current wallet behavior. Then introduce typed API clients and state-machine contracts in separate PRs.
