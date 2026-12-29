# Anoma Intent Wallet — Frontend

A React client for exploring intent-based asset workflows. The application currently provides wallet balance display, transfer submission, intent creation and activity history through a configured backend API.

> **Execution boundary:** this repository is a client application. It does not independently custody assets, validate chain settlement, authenticate solver claims, or prove that a displayed quote is executable. The backend and chain remain authoritative for account state and execution.

## Current capabilities

- Wallet views for balances, transfers, intent creation and history.
- Shared JSON API client with structured HTTP errors.
- Domain validation for intent and transfer inputs.
- Deterministic intent lifecycle transition rules.
- Idempotent in-memory event reconciliation for UI state.
- Asset display catalog and explicit handling of unpriced holdings.
- Unit tests for domain modules, API behavior and wallet interactions.

## Requirements

- Node.js 20 or later recommended.
- npm.
- A reachable Anoma intent backend implementing the endpoints listed below.

## Local development

```bash
npm ci
npm start
```

Create React App exposes the development server at `http://localhost:3000`.

### Environment

Set `REACT_APP_API_URL` to the backend API root, including its `/api` path where required. For compatibility, `NEXT_PUBLIC_API_URL` is also read by the current client. Do not place secrets in either variable: Create React App embeds client-side environment values into the browser bundle.

`REACT_APP_API_URL` (or the documented compatibility variable `NEXT_PUBLIC_API_URL`) must be explicitly configured. The client has no built-in production backend fallback. Missing configuration fails before a network request; never point a live build at the legacy demo backend.

## Backend endpoint surface currently used

| Method | Path | Client operation |
|---|---|---|
| GET | `/balance?user=...` | `getBalance` |
| GET | `/txs` | `getTransactions` |
| GET | `/intents` | `getIntents` |
| GET | `/prices` | `getPrices` |
| GET | `/faucet?user=...` | `requestFaucet` |
| POST | `/send` | `sendTransaction` |
| POST | `/intent` | `submitIntent` |

These paths reflect the frontend's current integration and are not a substitute for a versioned OpenAPI contract. Confirm request and response schemas against the backend before changing payloads.

## Quality gates

```bash
npm test -- --watchAll=false
npm run build
```

Every behavior change should include focused tests. CI currently exercises Node.js 18, 20 and 22; Node.js 20+ is the recommended local baseline.

## Repository map

- `src/App.js` — current wallet composition and screen-level orchestration.
- `src/api/` — HTTP transport and backend endpoint functions.
- `src/domain/` — pure validation, lifecycle, asset and portfolio rules.
- `src/hooks/` — reusable React hooks as the application is decomposed.
- `docs/architecture/` — system boundaries and domain contracts.
- `docs/roadmap/` — staged engineering milestones and measurement policy.

## Engineering principles

1. Keep domain rules pure and independently testable.
2. Treat backend and chain responses as untrusted input.
3. Never infer settlement from a client-side status change.
4. Never fabricate prices, balances, solver quotes, network support or transaction history.
5. Do not retry state-changing requests unless the backend supports explicit idempotency.
6. Keep secrets out of frontend code and build-time public environment variables.
7. Prefer small, reviewable pull requests with meaningful tests.
8. Preserve compatibility until backend contracts are verified and versioned.

## Security and production notes

The current demo account selector and browser-side API calls are not a production authentication or custody model. Before production wallet functionality, the system needs authenticated principals, server-enforced authorization, secure key custody/signing boundaries, chain/network verification, transaction simulation and confirmation tracking, rate limiting, abuse protection, and independent backend settlement evidence.

See [the frontend architecture](docs/architecture/FRONTEND_SYSTEM.md), [intent lifecycle](docs/architecture/INTENT_LIFECYCLE.md), and [engineering scale roadmap](docs/roadmap/ENGINEERING_SCALE.md).
