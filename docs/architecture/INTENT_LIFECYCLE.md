# Intent lifecycle contract

The frontend lifecycle module is a deterministic domain guard. It does not make network
requests, sign payloads, submit transactions, or assert that a chain operation occurred.

## States

`draft → validated → submitted → solving → proposed → accepted → executing → settled`

Exceptional terminal states are `rejected`, `cancelled`, `expired`, and `failed`.
A submitted intent may be rejected, cancelled, expired, or failed. Accepted intents
may proceed to execution, cancellation, or failure. Execution may settle or fail.

## Rules

- Every transition must be explicitly listed in `src/domain/lifecycle.js`.
- Terminal states cannot transition to another state.
- A transition returns a frozen copy and leaves its input unchanged.
- `previous_status` records the state before the transition.
- Metadata is additive and must be a plain object.
- Backend persistence and authoritative transition enforcement remain server responsibilities.

## Integration

Call `transitionIntent` only after validating the event that justifies the transition.
Do not infer `settled` from a submitted request or a successful HTTP response; settlement
requires authoritative execution evidence from the backend.
