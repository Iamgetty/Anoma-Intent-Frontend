import { buildUnifiedActivity } from "./unifiedActivity";

describe("buildUnifiedActivity", () => {
  const transfers = [
    { id: "tx-old", time: "2026-01-01T00:00:00Z" },
    { id: "tx-new", time: "2026-03-01T00:00:00Z" },
    { id: "tx-undated" },
  ];
  const intents = [
    { id: "intent-middle", created_at: "2026-02-01T00:00:00Z" },
    { id: "intent-newest", ts: "2026-04-01T00:00:00Z" },
  ];

  test("merges both record types into one newest-first timeline", () => {
    const items = buildUnifiedActivity(transfers, intents);
    expect(items.map((item) => `${item.kind}:${item.record.id}`)).toEqual([
      "intent:intent-newest",
      "transfer:tx-new",
      "intent:intent-middle",
      "transfer:tx-old",
      "transfer:tx-undated",
    ]);
  });

  test("supports oldest-first ordering across both record types", () => {
    const items = buildUnifiedActivity(transfers, intents, "oldest");
    expect(items.map((item) => item.record.id)).toEqual([
      "tx-old", "intent-middle", "tx-new", "intent-newest", "tx-undated",
    ]);
  });

  test("returns no timeline for an unsupported sort order", () => {
    expect(buildUnifiedActivity(
      [{ id: "tx", time: "2026-01-01T00:00:00Z" }],
      [{ id: "intent", time: "2026-02-01T00:00:00Z" }],
      "random"
    )).toEqual([]);
  });

  test("preserves stable ordering for equal timestamps", () => {
    const items = buildUnifiedActivity(
      [{ id: "tx", time: "2026-01-01T00:00:00Z" }],
      [{ id: "intent", time: "2026-01-01T00:00:00Z" }]
    );
    expect(items.map((item) => item.kind)).toEqual(["transfer", "intent"]);
  });

  test("handles missing collections and skips invalid records", () => {
    expect(buildUnifiedActivity(null, [null, "invalid"])).toEqual([]);
  });
});
