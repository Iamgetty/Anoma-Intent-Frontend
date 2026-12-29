import {
  canTransitionIntent,
  getAllowedIntentTransitions,
  IntentTransitionError,
  transitionIntent,
} from "./lifecycle";

describe("intent lifecycle", () => {
  test("starts a new intent in draft and permits validation", () => {
    const next = transitionIntent({ id: "intent-1" }, "validated");
    expect(next).toMatchObject({
      id: "intent-1",
      status: "validated",
      previous_status: "draft",
    });
  });

  test("returns a defensive copy of allowed transitions", () => {
    const allowed = getAllowedIntentTransitions("submitted");
    expect(allowed).toContain("solving");
    allowed.push("settled");
    expect(getAllowedIntentTransitions("submitted")).not.toContain("settled");
  });

  test("prevents skipping required lifecycle stages", () => {
    expect(canTransitionIntent("draft", "submitted")).toBe(false);
    expect(() => transitionIntent({ status: "draft" }, "settled"))
      .toThrow(IntentTransitionError);
  });

  test("prevents transitions out of terminal states", () => {
    ["settled", "rejected", "cancelled", "expired", "failed"].forEach((status) => {
      expect(getAllowedIntentTransitions(status)).toEqual([]);
      expect(() => transitionIntent({ status }, "submitted"))
        .toThrow(IntentTransitionError);
    });
  });

  test("preserves intent fields and records previous state", () => {
    const current = { id: "intent-2", status: "accepted", amount: 2 };
    const next = transitionIntent(current, "executing", { execution_ref: "paper-1" });
    expect(next).toEqual({
      id: "intent-2",
      status: "executing",
      amount: 2,
      execution_ref: "paper-1",
      previous_status: "accepted",
    });
    expect(current.status).toBe("accepted");
    expect(Object.isFrozen(next)).toBe(true);
  });

  test("rejects invalid input and unknown states", () => {
    expect(() => transitionIntent(null, "draft")).toThrow(IntentTransitionError);
    expect(() => transitionIntent({ status: "mystery" }, "draft"))
      .toThrow(IntentTransitionError);
    expect(() => getAllowedIntentTransitions("mystery")).toThrow(IntentTransitionError);
  });

  test("returns false for prototype property names and unknown statuses", () => {
    ["__proto__", "constructor", "toString", "hasOwnProperty", "unknown"].forEach((status) => {
      expect(canTransitionIntent(status, "validated")).toBe(false);
      expect(canTransitionIntent("draft", status)).toBe(false);
    });
  });


  test("defaults only an absent status and rejects malformed current statuses", () => {
    expect(transitionIntent({ id: "missing-status" }, "validated").status).toBe("validated");
    ["", null, 0, false, "__proto__", "constructor"].forEach((status) => {
      expect(() => transitionIntent({ status }, "validated")).toThrow(IntentTransitionError);
    });
  });


  test("does not use an inherited status as the current intent state", () => {
    const intent = Object.create({ status: "settled" });
    intent.id = "inherited-status";
    const next = transitionIntent(intent, "validated");
    expect(next.previous_status).toBe("draft");
    expect(next.status).toBe("validated");
  });



  test("rejects accessor-backed intent status and copied intent fields", () => {
    const statusAccessor = {};
    Object.defineProperty(statusAccessor, "status", {
      enumerable: true,
      get() { throw new Error("status getter executed"); },
    });
    expect(() => transitionIntent(statusAccessor, "validated")).toThrow(IntentTransitionError);

    const fieldAccessor = { status: "draft" };
    Object.defineProperty(fieldAccessor, "secret", {
      enumerable: true,
      get() { throw new Error("secret getter executed"); },
    });
    expect(() => transitionIntent(fieldAccessor, "validated")).toThrow(IntentTransitionError);
  });

  test("rejects accessor-backed transition metadata", () => {
    const metadata = {};
    Object.defineProperty(metadata, "execution_ref", {
      enumerable: true,
      get() { throw new Error("metadata getter executed"); },
    });
    expect(() => transitionIntent({ status: "accepted" }, "executing", metadata))
      .toThrow(IntentTransitionError);
  });

});
