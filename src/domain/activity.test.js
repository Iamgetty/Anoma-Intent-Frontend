import { filterAccountIntents, filterAccountTransactions } from "./activity";

describe("account activity filtering", () => {
  test("includes transfers sent or received by the selected account only", () => {
    const records = [
      { id: "a", from: "alice", to: "bob" },
      { id: "b", from: "carol", to: "alice" },
      { id: "c", from: "bob", to: "carol" },
      { id: "d", from: "alice", to: "alice" },
      { id: "e", to: "alice" },
      null,
    ];
    expect(filterAccountTransactions(records, "alice").map((item) => item.id))
      .toEqual(["a", "b", "d", "e"]);
  });

  test("includes intents created by the selected account only", () => {
    const records = [
      { id: "a", maker: "alice" },
      { id: "b", maker: "bob" },
      { id: "c" },
      null,
    ];
    expect(filterAccountIntents(records, "alice")).toEqual([{ id: "a", maker: "alice" }]);
  });

  test("fails closed for malformed collections and account identifiers", () => {
    expect(filterAccountTransactions(null, "alice")).toEqual([]);
    expect(filterAccountTransactions([{ from: "alice" }], "")).toEqual([]);
    expect(filterAccountIntents({}, "alice")).toEqual([]);
  });

  test("does not attribute activity using inherited account fields", () => {
    const inheritedTransaction = Object.create({ from: "alice" });
    const inheritedIntent = Object.create({ maker: "alice" });
    expect(filterAccountTransactions([inheritedTransaction], "alice")).toEqual([]);
    expect(filterAccountIntents([inheritedIntent], "alice")).toEqual([]);
  });

});
