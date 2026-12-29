import { createActivityCsv, createUnifiedActivityCsv } from "./activityExport";

describe("wallet activity CSV export", () => {
  test("exports transfers and intents with a stable header and record types", () => {
    const csv = createActivityCsv(
      [{ id: "tx-1", from: "alice", to: "bob", amount: "1.25", token: "ETH", time: "2026-12-22T12:00:00.000Z" }],
      [{ id: "intent-1", maker: "alice", amount: "2", from_asset: "ETH", to_asset: "XAN", status: "pending" }]
    );
    const rows = csv.split("\r\n");
    expect(rows[0]).toBe('"record_type","record_id","from","to","maker","amount","asset","status","transfer_type","timestamp"');
    expect(rows[1]).toContain('"transfer","tx-1","alice","bob"');
    expect(rows[1]).toContain('"1.25","ETH"');
    expect(rows[2]).toBe('"intent","intent-1","","","alice","2","ETH -> XAN","pending","",""');
  });

  test("keeps intent timestamps under the timestamp header, not transfer_type", () => {
    const csv = createActivityCsv([], [{
      id: "intent-time",
      maker: "alice",
      amount: "2",
      from_asset: "ETH",
      to_asset: "XAN",
      status: "pending",
      created_at: "2026-12-24T10:00:00Z",
    }]);
    expect(csv.split("\r\n")[1]).toBe(
      '"intent","intent-time","","","alice","2","ETH -> XAN","pending","","2026-12-24T10:00:00Z"'
    );
  });

  test("exports unified CSV rows in the same chronological order as the timeline", () => {
    const csv = createUnifiedActivityCsv(
      [{ id: "tx-old", from: "alice", to: "bob", amount: 1, token: "ETH", time: "2026-01-01T00:00:00Z" }],
      [{ id: "intent-new", maker: "carol", amount: 2, from_asset: "ETH", to_asset: "XAN", time: "2026-02-01T00:00:00Z" }]
    );
    const rows = csv.split("\r\n");
    expect(rows[1]).toContain('"intent","intent-new"');
    expect(rows[2]).toContain('"transfer","tx-old"');
    expect(createUnifiedActivityCsv(
      [{ id: "tx-old", from: "alice", to: "bob", amount: 1, token: "ETH", time: "2026-01-01T00:00:00Z" }],
      [{ id: "intent-new", maker: "carol", amount: 2, from_asset: "ETH", to_asset: "XAN", time: "2026-02-01T00:00:00Z" }],
      "oldest"
    ).split("\r\n")[1]).toContain('"transfer","tx-old"');
  });

  test("exports the first valid timestamp field for both activity types", () => {
    const csv = createActivityCsv(
      [{ id: "tx-time", time: "invalid", ts: "2026-12-22T10:00:00Z" }],
      [{ id: "intent-time", time: "", created_at: "2026-12-22T11:00:00Z" }]
    );
    expect(csv).toContain('"2026-12-22T10:00:00Z"');
    expect(csv).toContain('"2026-12-22T11:00:00Z"');
    expect(csv).not.toContain('"invalid"');
  });

  test("escapes quotes, commas and newlines in untrusted fields", () => {
    const csv = createActivityCsv([{ id: 'tx,"1', from: "alice,inc", to: "line\nbreak", amount: 1 }]);
    expect(csv).toContain('"tx,""1"');
    expect(csv).toContain('"alice,inc"');
    expect(csv).toContain('"line\nbreak"');
  });

  test("neutralizes spreadsheet formulas in exported text", () => {
    const csv = createActivityCsv([{ id: "=HYPERLINK(\"https://bad.example\")", from: "@SUM(1,1)", to: "+cmd" }]);
    expect(csv).toContain('"\'=HYPERLINK(""https://bad.example"")"');
    expect(csv).toContain('"\'@SUM(1,1)"');
    expect(csv).toContain('"\'+cmd"');
  });

  test("handles missing collections and skips invalid records", () => {
    expect(createActivityCsv()).toBe(createActivityCsv([], []));
    expect(createActivityCsv([null, "invalid"], [undefined])).toContain('"record_type"');
    expect(createActivityCsv([], []).split("\r\n")).toHaveLength(1);
  });

  test("exports safe blanks for malformed scalar fields and falls back to valid IDs", () => {
    const csv = createActivityCsv(
      [{
        id: { invalid: true },
        hash: "tx-safe",
        from: { address: "alice" },
        to: ["bob"],
        amount: { value: 1 },
        token: true,
        status: [],
        type: { name: "send" },
      }],
      [{
        id: ["invalid"],
        intent_id: "intent-safe",
        maker: { account: "alice" },
        amount: [],
        from_asset: { symbol: "ETH" },
        to_asset: ["XAN"],
        status: { state: "pending" },
      }]
    );
    const rows = csv.split("\r\n");
    expect(rows[1]).toBe('"transfer","tx-safe","","","","","","","",""');
    expect(rows[2]).toBe('"intent","intent-safe","","","","","","","",""');
    expect(csv).not.toContain("[object Object]");
  });

  test("keeps backend transfer type separate from transaction status", () => {
    const csv = createActivityCsv([
      { id: "tx-send", type: "send", amount: "1", token: "ETH" },
      { id: "tx-confirmed", type: "send", status: "confirmed", amount: "2", token: "ETH" },
    ], []);
    const rows = csv.split("\r\n");
    expect(rows[1]).toContain('"1","ETH","","send"');
    expect(rows[2]).toContain('"2","ETH","confirmed","send"');
  });

  test("exports oversized backend statuses as blank, consistently with activity display", () => {
    const oversizedStatus = "x".repeat(10000);
    const rows = createActivityCsv(
      [{ id: "tx-long-status", status: oversizedStatus }],
      [{ id: "intent-long-status", status: oversizedStatus }]
    ).split("\r\n");
    expect(rows[1]).toBe('"transfer","tx-long-status","","","","","","","",""');
    expect(rows[2]).toBe('"intent","intent-long-status","","","","","","","",""');
  });


  test("does not export inherited activity fields or identifiers", () => {
    const transaction = Object.create({
      id: "inherited-tx",
      from: "alice",
      amount: "5",
      token: "ETH",
      status: "confirmed",
      time: "2026-12-27T12:00:00Z",
    });
    transaction.to = "bob";
    const intent = Object.create({
      id: "inherited-intent",
      maker: "alice",
      amount: "2",
      from_asset: "ETH",
      to_asset: "USDC",
      status: "pending",
    });
    const csv = createActivityCsv([transaction], [intent]);
    expect(csv).not.toContain("inherited-tx");
    expect(csv).not.toContain("inherited-intent");
    expect(csv).not.toContain("alice");
    expect(csv).not.toContain("confirmed");
    expect(csv).not.toContain("pending");
    expect(csv).toContain('"transfer","","","bob"');
    expect(csv).toContain('"intent","","","",""');
  });



  test("does not execute accessor-backed fields while exporting activity", () => {
    const transaction = { to: "bob", amount: "1", token: "ETH" };
    Object.defineProperty(transaction, "from", {
      enumerable: true,
      get() { throw new Error("sender getter executed"); },
    });
    Object.defineProperty(transaction, "id", {
      enumerable: true,
      get() { throw new Error("id getter executed"); },
    });
    expect(() => createActivityCsv([transaction], [])).not.toThrow();
    const csv = createActivityCsv([transaction], []);
    expect(csv).toContain('"transfer","","","bob"');
    expect(csv).not.toContain("sender getter executed");
  });

});
