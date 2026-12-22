import { buildActivityView } from "./activityView";

describe("buildActivityView", () => {
  const transfers = [
    { id: "older", time: "2026-01-01T00:00:00Z" },
    { id: "newer", time: "2026-03-01T00:00:00Z" },
    { id: "undated" },
    { id: "middle", time: "2026-02-01T00:00:00Z" },
  ];
  const intents = [
    { id: "intent-old", created_at: "2026-01-01T00:00:00Z" },
    { id: "intent-new", created_at: "2026-02-01T00:00:00Z" },
  ];

  test("sorts newest first by default without mutating source arrays", () => {
    const original = [...transfers];
    const view = buildActivityView(transfers, intents);
    expect(view.transactions.map((item) => item.id)).toEqual(["newer", "middle", "older", "undated"]);
    expect(transfers).toEqual(original);
  });

  test("sorts oldest first and keeps undated records last", () => {
    const view = buildActivityView(transfers, intents, "all", "oldest");
    expect(view.transactions.map((item) => item.id)).toEqual(["older", "middle", "newer", "undated"]);
  });

  test("filters to transfers only", () => {
    const view = buildActivityView(transfers, intents, "transfers");
    expect(view.transactions).toHaveLength(4);
    expect(view.intents).toHaveLength(0);
  });

  test("filters to intents only", () => {
    const view = buildActivityView(transfers, intents, "intents");
    expect(view.transactions).toHaveLength(0);
    expect(view.intents.map((item) => item.id)).toEqual(["intent-new", "intent-old"]);
  });

  test("handles malformed collections and unknown control values safely", () => {
    const view = buildActivityView(null, undefined, "unknown", "unknown");
    expect(view).toEqual({ transactions: [], intents: [] });
  });

  test("applies inclusive date boundaries and excludes undated records", () => {
    const view = buildActivityView(
      transfers,
      intents,
      "all",
      "newest",
      "2026-02-01",
      "2026-03-01"
    );
    expect(view.transactions.map((item) => item.id)).toEqual(["newer", "middle"]);
    expect(view.intents.map((item) => item.id)).toEqual(["intent-new"]);
  });

  test("returns an empty view for invalid or reversed date ranges", () => {
    expect(buildActivityView(transfers, intents, "all", "newest", "not-a-date", "")).toEqual({
      transactions: [],
      intents: [],
    });
    expect(buildActivityView(transfers, intents, "all", "newest", "2026-03-02", "2026-03-01")).toEqual({
      transactions: [],
      intents: [],
    });
  });

  test("preserves undated records when no date range is selected", () => {
    const view = buildActivityView([{ id: "undated" }], []);
    expect(view.transactions.map((item) => item.id)).toEqual(["undated"]);
  });

  test("preserves stable ordering for equal timestamps", () => {
    const equal = [{ id: "first", time: "2026-01-01T00:00:00Z" }, { id: "second", time: "2026-01-01T00:00:00Z" }];
    expect(buildActivityView(equal, []).transactions.map((item) => item.id)).toEqual(["first", "second"]);
  });
});
