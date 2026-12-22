# Intent event reconciliation

`applyIntentEvent` applies a validated lifecycle event to an in-memory intent snapshot.
It reuses the lifecycle transition table and returns a new frozen snapshot with appended
event history. It does not persist events, establish event authenticity, or replace backend
ordering and concurrency controls.

## Event envelope

- `event_id`: stable non-empty identifier used for idempotent replay.
- `to_status`: one of the lifecycle statuses, subject to allowed transition rules.
- `occurred_at`: canonical ISO-8601 UTC timestamp.
- `metadata`: optional object retained as event metadata.

## Replay and conflict behavior

- Replaying the same event identifier with identical content returns the original snapshot.
- Reusing an event identifier with different content raises `IntentEventError`.
- A new event that attempts an illegal lifecycle transition is rejected.
- History is append-only within the returned snapshot; prior snapshots are not mutated.

## Production boundary

A production event consumer must still authenticate event sources, verify signatures or
transport identity where applicable, enforce per-intent ordering and concurrency, persist
events durably, and reconcile against authoritative backend state. Client-side event
history is diagnostic state only.
