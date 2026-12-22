# Anoma Intent Platform — Foundation

## Direction

Evolve the existing wallet frontend into a modular intent-centric application. The platform should let a user express a desired outcome while independent infrastructure discovers, evaluates and executes a valid solution.

This repository is the frontend and shared client-domain layer. It must not silently become a custody service, solver, settlement authority or source of chain truth.

## Initial bounded context map

- **Identity & session:** authenticated principal, session lifecycle and authorization-aware UI.
- **Assets & networks:** canonical asset identifiers, chain/network metadata and supported-asset registry.
- **Intent authoring:** user goals, constraints, expiry and explicit consent.
- **Discovery:** read-only solver/route discovery and quote comparison.
- **Execution tracking:** submitted operation state, confirmations and reconciliation.
- **Portfolio:** balances and activity sourced from trusted backend/indexer APIs.
- **Developer platform:** typed client, API contracts, examples and integration guides.
- **Operations:** health, telemetry, feature flags and incident visibility.

## Intent lifecycle (proposed contract)

`draft → validated → submitted → solving → proposed → accepted → executing → settled`

Terminal or exception states: `rejected`, `expired`, `cancelled`, `failed`, `requires_review`.

Transitions must be explicit and validated by the authoritative backend. The frontend may display state but cannot assert settlement based only on a local response.

## Domain invariants

1. Amounts are finite and strictly positive.
2. Asset identifiers are normalized before they cross an API boundary.
3. A swap cannot exchange an asset for itself.
4. Unknown actions are rejected, never guessed.
5. User intent is distinct from solver proposals and execution receipts.
6. No real transaction is submitted without explicit user authorization and server-side policy checks.

## Architecture boundaries

- Keep domain rules pure and independent of React and network clients.
- Put HTTP access behind service modules; components should not own endpoint construction.
- Treat all remote responses as untrusted runtime data.
- Keep secrets out of browser bundles and repository history.
- Use decimal-safe representations for financial values at API boundaries; do not rely on binary floating-point for settlement arithmetic.
- No mock balances, fake quotes or simulated success in production-facing screens.

## Quality gates

- Unit tests for domain invariants and state transitions.
- Contract tests for API request/response schemas.
- Component tests for user consent and error states.
- Build and lint checks on every pull request.
- Dependency and secret scanning in CI.
- Accessibility checks for keyboard navigation, labels and contrast.

## Delivery sequence

1. Domain foundation and tests.
2. Typed API boundary and runtime schema validation.
3. Intent lifecycle state machine.
4. Asset/network registry and capability discovery.
5. Solver quote comparison (read-only first).
6. Consent, execution handoff and receipt verification.
7. Portfolio and activity reconciliation.
8. Security hardening, observability and release automation.

Each stage should land as independently reviewable changes with evidence. Do not inflate change counts or LOC with generated repetition.
