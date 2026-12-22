# Frontend system architecture

## Purpose and scope

The frontend is the user-facing intent wallet. It collects user input, presents backend-supplied account and market data, and renders intent lifecycle information. It is not the source of truth for custody, authorization, solver execution, or settlement.

## Layer boundaries

```text
React screens (src/App.js)
        |
        v
API client (src/api/)
        |
        v
Backend HTTP API
        |
        v
Authoritative account, solver and execution services

Pure domain modules (src/domain/) are shared by screens and tests.
They validate and transform data but do not call the network.
```

### Presentation layer

The React application owns navigation, form state and rendering. It should not embed endpoint URLs, duplicate domain validation, or decide that an on-chain operation has settled.

### API boundary

`src/api/client.js` owns URL construction, HTTP transport, JSON parsing and HTTP error normalization. Endpoint functions preserve the currently integrated backend paths. API response payloads are runtime data and must be validated before being trusted by a screen.

### Domain layer

- `intent.js`: normalized intent inputs and action validation.
- `lifecycle.js`: allowed lifecycle transitions.
- `events.js`: immutable in-memory application of lifecycle events with replay protection.
- `transaction.js`: transfer and swap form validation.
- `assets.js`: display metadata and price identifier lookup.
- `portfolio.js`: display-only valuation with explicit unpriced holdings.

Domain helpers must remain deterministic and side-effect free. Do not add network access, storage, signing, or execution to these modules.

## Data authority

| Data | Authority | Frontend responsibility |
|---|---|---|
| Account identity and permissions | Authenticated backend | Display only after verified session |
| Balances | Backend/chain indexer | Render supplied values; show freshness |
| Asset identity and network | Chain registry/backend | Do not infer from symbol alone |
| Market price | Identified market data source | Show source and timestamp when available |
| Solver proposal | Authenticated solver/backend | Display as untrusted until verified |
| Execution state | Execution service and chain | Reconcile; never self-certify settlement |
| Settlement/finality | Chain evidence plus backend verifier | Show only verified evidence |

## Request behavior

- Read requests may be refreshed or cancelled by the UI.
- State-changing requests must not be automatically retried without a backend idempotency contract.
- HTTP success is not proof of business success; inspect the documented response schema.
- A timeout or lost connection after a write is an unknown outcome, not proof of failure. Reconcile with the backend before offering a second submission.

## Intent lifecycle boundary

The client transition table is a presentation and validation aid. The backend must enforce transitions independently. A client-generated event history is neither durable nor authenticated evidence.

## Asset and valuation boundary

Asset symbols are labels, not globally unique token identifiers. The current catalog supports display and market-price mapping only. Production asset identity must include a verified network and contract/native asset identifier. Portfolio valuation is incomplete whenever any displayed holding lacks a valid quote.

## Production prerequisites

- Versioned API schema and generated or contract-tested client types.
- Authenticated session and server-side authorization.
- Verified network and asset registry.
- Quote provenance, timestamp, expiry and slippage constraints.
- Solver identity and proposal verification.
- Transaction signing isolated from ordinary UI state.
- Chain confirmation and finality verification.
- Durable event delivery, ordering, replay and reconciliation.
- Observability, privacy controls and accessibility coverage.
