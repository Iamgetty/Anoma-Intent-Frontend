import { buildActivityView, collectActivityStatuses, getActivityStatusCounts } from "./activityView";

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

  test("keeps both feeds for the unified timeline mode", () => {
    const view = buildActivityView(transfers, intents, "timeline");
    expect(view.transactions).toHaveLength(transfers.length);
    expect(view.intents).toHaveLength(intents.length);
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

  test("uses the first valid timestamp field consistently with activity display", () => {
    const records = [
      { id: "fallback-ts", time: "not-a-date", ts: "2026-02-01T12:00:00Z" },
      { id: "fallback-created", time: "", created_at: "2026-02-02T12:00:00Z" },
      { id: "undated", time: "not-a-date" },
    ];
    expect(buildActivityView(records, []).transactions.map((item) => item.id))
      .toEqual(["fallback-created", "fallback-ts", "undated"]);
    expect(buildActivityView(records, [], "all", "newest", "2026-02-01", "2026-02-02").transactions.map((item) => item.id))
      .toEqual(["fallback-created", "fallback-ts"]);
  });

  test("fails closed for unsupported activity type and sort controls", () => {
    const records = [{ id: "tx-1", time: "2026-01-01T00:00:00Z" }];
    expect(buildActivityView(records, intents, "unknown", "newest"))
      .toEqual({ transactions: [], intents: [] });
    expect(buildActivityView(records, intents, "all", "random"))
      .toEqual({ transactions: [], intents: [] });
  });

  test("returns an empty view for invalid or reversed date ranges", () => {
    expect(buildActivityView(transfers, intents, "all", "newest", "2026-02-31", "")).toEqual({
      transactions: [],
      intents: [],
    });
    expect(buildActivityView(transfers, intents, "all", "newest", "not-a-date", "")).toEqual({
      transactions: [],
      intents: [],
    });
    expect(buildActivityView(transfers, intents, "all", "newest", "2026-03-02", "2026-03-01")).toEqual({
      transactions: [],
      intents: [],
    });
  });

  test("filters both feeds by exact backend status", () => {
    const statusView = buildActivityView(
      [
        { id: "confirmed", status: "confirmed", time: "2026-01-01T00:00:00Z" },
        { id: "pending", status: "pending", time: "2026-01-02T00:00:00Z" },
        { id: "unreported", time: "2026-01-03T00:00:00Z" },
      ],
      [{ id: "intent-confirmed", status: "confirmed", created_at: "2026-01-04T00:00:00Z" }],
      "all",
      "newest",
      "",
      "",
      "confirmed"
    );
    expect(statusView.transactions.map((item) => item.id)).toEqual(["confirmed"]);
    expect(statusView.intents.map((item) => item.id)).toEqual(["intent-confirmed"]);
  });

  test("can filter records whose backend status is absent", () => {
    const view = buildActivityView(
      [{ id: "no-status" }, { id: "with-status", status: "pending" }],
      [],
      "all",
      "newest",
      "",
      "",
      "__missing_status__"
    );
    expect(view.transactions.map((item) => item.id)).toEqual(["no-status"]);
  });

  test("collects unique non-empty statuses from both feeds", () => {
    expect(collectActivityStatuses(
      [{ status: "pending" }, { status: "confirmed" }, { status: "pending" }],
      [{ status: " settled " }, { status: "" }, { status: 4 }]
    )).toEqual(["confirmed", "pending", "settled"]);
  });

  test("preserves undated records when no date range is selected", () => {
    const view = buildActivityView([{ id: "undated" }], []);
    expect(view.transactions.map((item) => item.id)).toEqual(["undated"]);
  });

  test("preserves stable ordering for equal timestamps", () => {
    const equal = [{ id: "first", time: "2026-01-01T00:00:00Z" }, { id: "second", time: "2026-01-01T00:00:00Z" }];
    expect(buildActivityView(equal, []).transactions.map((item) => item.id)).toEqual(["first", "second"]);
  });

  test("counts each reported status and records with missing or invalid status across both feeds", () => {
    expect(getActivityStatusCounts(
      [{ status: "pending" }, { status: "confirmed" }, { status: "pending" }, {}],
      [{ status: " confirmed " }, { status: "" }, { status: 4 }]
    )).toEqual({
      all: 7,
      byStatus: { pending: 2, confirmed: 2 },
      missing: 3,
    });
  });

  test("filters transfers sent by and received by the selected account", () => {
    const records = [
      { id: "sent", from: "alice", to: "bob" },
      { id: "received", from: "carol", to: "alice" },
      { id: "other", from: "bob", to: "carol" },
    ];
    expect(buildActivityView(records, [{ id: "intent", maker: "alice" }], "all", "newest", "", "", "all", "sent", "alice"))
      .toMatchObject({ transactions: [{ id: "sent" }], intents: [] });
    expect(buildActivityView(records, [], "all", "newest", "", "", "all", "received", "alice").transactions)
      .toEqual([{ id: "received", from: "carol", to: "alice" }]);
  });

  test("does not match inherited sender or recipient fields in direction filters", () => {
    const inheritedSender = Object.assign(Object.create({ from: "alice" }), { id: "inherited-sender" });
    const inheritedRecipient = Object.assign(Object.create({ to: "alice" }), { id: "inherited-recipient" });
    const ownSender = { id: "own-sender", from: "alice" };
    const ownRecipient = { id: "own-recipient", to: "alice" };

    expect(buildActivityView([inheritedSender, ownSender], [], "all", "newest", "", "", "all", "sent", "alice").transactions)
      .toEqual([ownSender]);
    expect(buildActivityView([inheritedRecipient, ownRecipient], [], "all", "newest", "", "", "all", "received", "alice").transactions)
      .toEqual([ownRecipient]);
  });

  test("fails closed for direction filters without a selected account or known direction", () => {
    expect(buildActivityView([{ from: "alice", to: "bob" }], [], "all", "newest", "", "", "all", "sent").transactions)
      .toEqual([]);
    expect(buildActivityView([{ from: "alice", to: "bob" }], [], "all", "newest", "", "", "all", "unknown", "alice").transactions)
      .toEqual([]);
  });

  test("counts prototype-shaped backend status strings as ordinary statuses", () => {
    expect(getActivityStatusCounts([
      { status: "__proto__" },
      { status: "constructor" },
      { status: "toString" },
      { status: "__proto__" },
    ], [])).toEqual({
      all: 4,
      byStatus: Object.fromEntries([["__proto__", 2], ["constructor", 1], ["toString", 1]]),
      missing: 0,
    });
  });

  test("returns zeroed status counts for unavailable collections", () => {
    expect(getActivityStatusCounts(null, undefined)).toEqual({
      all: 0,
      byStatus: {},
      missing: 0,
    });
  });

  test("treats oversized backend status strings as missing", () => {
    const transactions = [
      { id: "tx-long-status", from: "alice", to: "bob", status: "x".repeat(10000) },
      { id: "tx-padded-status", from: "alice", to: "bob", status: `${" ".repeat(1000)}pending` },
    ];
    expect(collectActivityStatuses(transactions, [])).toEqual([]);
    expect(getActivityStatusCounts(transactions, [])).toMatchObject({ all: 2, missing: 2 });
    expect(buildActivityView(transactions, [], "all", "newest", "", "", "__missing_status__").transactions)
      .toHaveLength(2);
  });


  test("does not count inherited status fields", () => {
    const inheritedStatus = Object.create({ status: "confirmed" });
    expect(collectActivityStatuses([inheritedStatus], [])).toEqual([]);
    expect(getActivityStatusCounts([inheritedStatus], [])).toMatchObject({ all: 1, missing: 1 });
  });



  test("ignores accessor-backed direction fields without invoking getters", () => {
    const transaction = { time: "2026-12-22T12:00:00.000Z" };
    Object.defineProperty(transaction, "from", {
      get() { throw new Error("from getter executed"); },
    });
    Object.defineProperty(transaction, "to", {
      get() { throw new Error("to getter executed"); },
    });
    expect(() => buildActivityView([transaction], [], "all", "newest", "", "", "all", "sent", "alice"))
      .not.toThrow();
    expect(buildActivityView([transaction], [], "all", "newest", "", "", "all", "sent", "alice").transactions)
      .toEqual([]);
  });

});
