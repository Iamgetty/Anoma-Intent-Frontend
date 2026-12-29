import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import ActivityHistory from "./ActivityHistory";
import { downloadActivityCsv } from "../domain/activityExport";

jest.mock("../domain/activityExport", () => ({
  createActivityCsv: jest.fn(() => "activity-csv"),
  createUnifiedActivityCsv: jest.fn(() => "timeline-csv"),
  downloadActivityCsv: jest.fn(),
}));

describe("ActivityHistory", () => {
  test("renders supplied transfer and intent records", () => {
    render(
      <ActivityHistory
        transactions={[{ id: "tx-1", from: "alice", to: "bob", amount: 2, token: "ETH" }]}
        intents={[{ id: "intent-1", maker: "alice", amount: 1, from_asset: "ETH", to_asset: "XAN" }]}
      />
    );
    expect(screen.getByText("alice → bob")).toBeTruthy();
    expect(screen.getByText("2 ETH")).toBeTruthy();
    expect(screen.getByText("alice wants to swap 1 ETH → XAN")).toBeTruthy();
    expect(screen.getByRole("list", { name: "Transfers" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Intents" })).toBeTruthy();
  });

  test("allows manual activity refresh when both feeds are healthy", () => {
    const onRetry = jest.fn();
    render(
      <ActivityHistory
        transactions={[]}
        intents={[]}
        onRetry={onRetry}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Refresh activity" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("renders safe fallbacks for malformed activity scalar fields", () => {
    render(
      <ActivityHistory
        transactions={[{
          id: "tx-malformed",
          from: { address: "alice" },
          to: ["bob"],
          amount: { value: 2 },
          token: { symbol: "ETH" },
          type: { name: "send" },
        }]}
        intents={[{
          id: "intent-malformed",
          maker: { account: "alice" },
          amount: { value: 1 },
          from_asset: ["ETH"],
          to_asset: { symbol: "XAN" },
          status: { state: "pending" },
        }]}
      />
    );

    const transferRow = screen.getByRole("list", { name: "Transfers" }).querySelector("li");
    const intentRow = screen.getByRole("list", { name: "Intents" }).querySelector("li");
    expect(transferRow.textContent).toContain("— → —");
    expect(intentRow.textContent).toContain("— wants to swap — — → —");
    expect(intentRow.textContent).not.toContain("[object Object]");

    fireEvent.change(screen.getByRole("combobox", { name: "Activity type" }), { target: { value: "timeline" } });
    const timelineRows = Array.from(screen.getByRole("list", { name: "Unified activity" }).querySelectorAll("li"));
    expect(timelineRows).toHaveLength(2);
    expect(timelineRows.some((row) => row.textContent.includes("— → —"))).toBe(true);
    expect(timelineRows.some((row) => row.textContent.includes("— wants to swap — — → —"))).toBe(true);
  });

  test("falls back to valid hash and intent IDs when primary identifiers are malformed", () => {
    render(
      <ActivityHistory
        transactions={[{
          id: { invalid: true },
          hash: "tx-hash-fallback",
          from: "alice",
          to: "bob",
          amount: 1,
          token: "ETH",
        }]}
        intents={[{
          id: ["invalid"],
          intent_id: "intent-id-fallback",
          maker: "alice",
          amount: 1,
          from_asset: "ETH",
          to_asset: "XAN",
        }]}
      />
    );

    expect(screen.getByLabelText("Transaction ID").textContent).toBe("tx-hash-fallback");
    expect(screen.getByLabelText("Intent ID").textContent).toBe("intent-id-fallback");

    fireEvent.change(screen.getByRole("combobox", { name: "Activity type" }), { target: { value: "timeline" } });
    expect(screen.getByLabelText("Transaction ID").textContent).toBe("tx-hash-fallback");
    expect(screen.getByLabelText("Intent ID").textContent).toBe("intent-id-fallback");
  });

  test("keeps the last loaded intents visible when a refresh error occurs", () => {
    render(
      <ActivityHistory
        transactions={[]}
        intents={[{ id: "intent-stale", maker: "alice", amount: 1, from_asset: "ETH", to_asset: "XAN" }]}
        intentsError="Intent service unavailable"
        onRetry={jest.fn()}
      />
    );
    expect(screen.getByText("Intent service unavailable")).toBeTruthy();
    expect(screen.getByText("Showing the last successfully loaded intents.")).toBeTruthy();
    expect(screen.getByText("alice wants to swap 1 ETH → XAN")).toBeTruthy();
  });

  test("shows a safe fallback when activity export rejects with a non-Error value", () => {
    downloadActivityCsv.mockImplementationOnce(() => { throw null; });
    render(
      <ActivityHistory
        transactions={[{ id: "tx-1", from: "alice", to: "bob", amount: 1, token: "ETH" }]}
        intents={[]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Export all filtered activity (CSV)" }));
    expect(screen.getByRole("alert").textContent).toContain("Unable to export activity.");
  });

  test("renders empty states without inventing history", () => {
    render(<ActivityHistory transactions={[]} intents={[]} />);
    expect(screen.getByText("No transactions yet")).toBeTruthy();
    expect(screen.getByText("No intents yet")).toBeTruthy();
  });

  test("handles missing collection props as empty collections", () => {
    render(<ActivityHistory />);
    expect(screen.getByText("No transactions yet")).toBeTruthy();
    expect(screen.getByText("No intents yet")).toBeTruthy();
  });

  test("shows independent feed errors while the unified timeline retains last-loaded records", () => {
    const onRetry = jest.fn();
    render(
      <ActivityHistory
        transactions={[{ id: "tx-stale", from: "alice", to: "bob", amount: 1, token: "ETH" }]}
        intents={[{ id: "intent-stale", maker: "alice", amount: 2, from_asset: "ETH", to_asset: "XAN" }]}
        transactionsError="Transaction feed offline"
        intentsError="Intent feed offline"
        onRetry={onRetry}
      />
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Activity type" }), { target: { value: "timeline" } });
    expect(screen.getByText("Transaction feed unavailable: Transaction feed offline")).toBeTruthy();
    expect(screen.getByText("Intent feed unavailable: Intent feed offline")).toBeTruthy();
    expect(screen.getByText("Showing the last successfully loaded transfers.")).toBeTruthy();
    expect(screen.getByText("Showing the last successfully loaded intents.")).toBeTruthy();
    expect(screen.getByText("alice → bob")).toBeTruthy();
    expect(screen.getByText("alice wants to swap 2 ETH → XAN")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Retry activity loading" })[0]);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("shows independent transaction and intent errors with a retry action", () => {
    const onRetry = jest.fn();
    render(
      <ActivityHistory
        transactions={[]}
        intents={[]}
        transactionsError="Transaction feed unavailable"
        intentsError="Intent feed unavailable"
        onRetry={onRetry}
      />
    );
    expect(screen.getByText("Transaction feed unavailable")).toBeTruthy();
    expect(screen.getByText("Intent feed unavailable")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Retry activity loading" })[0]);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("keeps the last loaded transfers visible when a refresh error occurs", () => {
    render(
      <ActivityHistory
        transactions={[{ id: "tx-stale", from: "alice", to: "bob", amount: 2, token: "ETH" }]}
        intents={[]}
        transactionsError="Transaction service unavailable"
        onRetry={jest.fn()}
      />
    );
    expect(screen.getByText("Transaction service unavailable")).toBeTruthy();
    expect(screen.getByText("Showing the last successfully loaded transfers.")).toBeTruthy();
    expect(screen.getByText("alice → bob")).toBeTruthy();
  });

  test("searches transfer and intent records case-insensitively", () => {
    render(
      <ActivityHistory
        transactions={[
          { id: "tx-1", from: "alice", to: "bob", amount: 2, token: "ETH" },
          { id: "tx-2", from: "carol", to: "dave", amount: 5, token: "USDC" },
        ]}
        intents={[
          { id: "intent-1", maker: "alice", amount: 1, from_asset: "ETH", to_asset: "XAN" },
          { id: "intent-2", maker: "carol", amount: 3, from_asset: "BTC", to_asset: "USDC" },
        ]}
      />
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Search activity" }), {
      target: { value: "alice" },
    });
    expect(screen.getByText("alice → bob")).toBeTruthy();
    expect(screen.getByText("alice wants to swap 1 ETH → XAN")).toBeTruthy();
    expect(screen.queryByText("carol → dave")).toBeNull();
    expect(screen.queryByText("carol wants to swap 3 BTC → USDC")).toBeNull();
  });

  test("shows a clear no-match state and restores records when cleared", () => {
    render(
      <ActivityHistory
        transactions={[{ id: "tx-1", from: "alice", to: "bob", amount: 2, token: "ETH" }]}
        intents={[]}
      />
    );
    const search = screen.getByRole("searchbox", { name: "Search activity" });
    fireEvent.change(search, { target: { value: "not-present" } });
    expect(screen.getByText("No transfers match your filters")).toBeTruthy();
    fireEvent.change(search, { target: { value: "" } });
    expect(screen.getByText("alice → bob")).toBeTruthy();
  });

  test("filters the visible history by activity type", () => {
    render(
      <ActivityHistory
        transactions={[{ id: "tx-1", from: "alice", to: "bob", amount: 1, token: "ETH" }]}
        intents={[{ id: "intent-1", maker: "alice", amount: 2, from_asset: "ETH", to_asset: "XAN" }]}
      />
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Activity type" }), { target: { value: "transfers" } });
    expect(screen.getByText("alice → bob")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Intents" })).toBeNull();
    fireEvent.change(screen.getByRole("combobox", { name: "Activity type" }), { target: { value: "intents" } });
    expect(screen.queryByRole("list", { name: "Transfers" })).toBeNull();
    expect(screen.getByText("alice wants to swap 2 ETH → XAN")).toBeTruthy();
  });

  test("filters sent and received transfers relative to the selected account", () => {
    render(
      <ActivityHistory
        accountId="alice"
        transactions={[
          { id: "sent", from: "alice", to: "bob", amount: 1, token: "ETH" },
          { id: "received", from: "carol", to: "alice", amount: 2, token: "ETH" },
          { id: "other", from: "bob", to: "carol", amount: 3, token: "ETH" },
        ]}
        intents={[{ id: "intent", maker: "alice", amount: 1, from_asset: "ETH", to_asset: "XAN" }]}
      />
    );
    const direction = screen.getByRole("combobox", { name: "Transfer direction" });
    fireEvent.change(direction, { target: { value: "sent" } });
    expect(screen.getByText("alice → bob")).toBeTruthy();
    expect(screen.queryByText("carol → alice")).toBeNull();
    expect(screen.queryByText("alice wants to swap 1 ETH → XAN")).toBeNull();

    fireEvent.change(direction, { target: { value: "received" } });
    expect(screen.getByText("carol → alice")).toBeTruthy();
    expect(screen.queryByText("alice → bob")).toBeNull();
    expect(screen.queryByText("bob → carol")).toBeNull();
  });

  test("does not expose direction filtering without a selected account", () => {
    render(<ActivityHistory transactions={[{ id: "tx", from: "alice", to: "bob", amount: 1, token: "ETH" }]} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Transfer direction" }), { target: { value: "sent" } });
    expect(screen.queryByText("alice → bob")).toBeNull();
  });

  test("sorts transfers chronologically and restores newest-first order", () => {
    const { container } = render(
      <ActivityHistory
        transactions={[
          { id: "older", from: "alice", to: "bob", amount: 1, token: "ETH", time: "2026-01-01T00:00:00Z" },
          { id: "newer", from: "carol", to: "dave", amount: 2, token: "ETH", time: "2026-03-01T00:00:00Z" },
        ]}
        intents={[]}
      />
    );
    const getIds = () => Array.from(container.querySelectorAll('[aria-label="Transfers"] li')).map((item) => item.textContent);
    expect(getIds()[0]).toContain("carol");
    fireEvent.change(screen.getByRole("combobox", { name: "Activity sort order" }), { target: { value: "oldest" } });
    expect(getIds()[0]).toContain("alice");
    fireEvent.change(screen.getByRole("combobox", { name: "Activity sort order" }), { target: { value: "newest" } });
    expect(getIds()[0]).toContain("carol");
  });

  test("filters activity by an inclusive date range and clears the range", () => {
    render(
      <ActivityHistory
        transactions={[
          { id: "older", from: "alice", to: "bob", amount: 1, token: "ETH", time: "2026-01-01T00:00:00Z" },
          { id: "newer", from: "carol", to: "dave", amount: 2, token: "ETH", time: "2026-03-01T23:59:59Z" },
        ]}
        intents={[]}
      />
    );
    fireEvent.change(screen.getByLabelText("Activity start date"), { target: { value: "2026-03-01" } });
    expect(screen.queryByText("alice → bob")).toBeNull();
    expect(screen.getByText("carol → dave")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear date range" }));
    expect(screen.getByText("alice → bob")).toBeTruthy();
  });

  test("shows copyable identifiers for transfers and intents", () => {
    render(
      <ActivityHistory
        transactions={[{ id: "tx-copy-1", from: "alice", to: "bob", amount: 1, token: "ETH" }]}
        intents={[{ intent_id: "intent-copy-1", maker: "alice", amount: 2, from_asset: "ETH", to_asset: "XAN" }]}
      />
    );
    expect(screen.getByLabelText("Transaction ID").textContent).toBe("tx-copy-1");
    expect(screen.getByLabelText("Intent ID").textContent).toBe("intent-copy-1");
    expect(screen.getByRole("button", { name: "Copy Transaction ID: tx-copy-1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy Intent ID: intent-copy-1" })).toBeTruthy();
  });

  test("shows transfers and intents together in chronological unified timeline", () => {
    render(
      <ActivityHistory
        transactions={[
          { id: "tx-old", from: "alice", to: "bob", amount: 1, token: "ETH", time: "2026-01-01T00:00:00Z" },
          { id: "tx-new", from: "carol", to: "dave", amount: 2, token: "ETH", time: "2026-02-01T00:00:00Z" },
        ]}
        intents={[
          { id: "intent-newest", maker: "erin", amount: 3, from_asset: "ETH", to_asset: "XAN", created_at: "2026-03-01T00:00:00Z" },
        ]}
      />
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Activity type" }), { target: { value: "timeline" } });
    const list = screen.getByRole("list", { name: "Unified activity" });
    const rows = Array.from(list.querySelectorAll("li")).map((item) => item.textContent);
    expect(rows[0]).toContain("erin wants to swap 3 ETH → XAN");
    expect(rows[1]).toContain("carol → dave");
    expect(rows[2]).toContain("alice → bob");
    expect(screen.queryByRole("list", { name: "Transfers" })).toBeNull();
    expect(screen.queryByRole("list", { name: "Intents" })).toBeNull();

    fireEvent.change(screen.getByRole("combobox", { name: "Activity sort order" }), { target: { value: "oldest" } });
    expect(list.querySelector("li").textContent).toContain("alice → bob");
  });

  test("uses distinct React keys when a transfer and intent share an identifier", () => {
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(
        <ActivityHistory
          transactions={[{ id: "shared-id", from: "alice", to: "bob", amount: 1, token: "ETH" }]}
          intents={[{ id: "shared-id", maker: "alice", amount: 1, from_asset: "ETH", to_asset: "XAN" }]}
        />
      );
      fireEvent.change(screen.getByRole("combobox", { name: "Activity type" }), { target: { value: "timeline" } });
      expect(screen.getByRole("list", { name: "Unified activity" }).querySelectorAll("li")).toHaveLength(2);
      expect(consoleError.mock.calls.flat().join(" ")).not.toContain("same key");
    } finally {
      consoleError.mockRestore();
    }
  });

  test("preserves transfer row state when hash-only records are reordered", async () => {
    const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    const writeText = jest.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    try {
      render(
        <ActivityHistory
          transactions={[
            { hash: "tx-old", from: "alice", to: "bob", amount: 1, token: "ETH", time: "2026-01-01T00:00:00Z" },
            { hash: "tx-new", from: "carol", to: "dave", amount: 2, token: "ETH", time: "2026-02-01T00:00:00Z" },
          ]}
        />
      );
      fireEvent.change(screen.getByRole("combobox", { name: "Activity type" }), { target: { value: "timeline" } });
      const list = screen.getByRole("list", { name: "Unified activity" });
      fireEvent.click(within(list.querySelectorAll("li")[0]).getByRole("button", { name: "Copy Transaction ID: tx-new" }));
      await waitFor(() => expect(within(list.querySelectorAll("li")[0]).getByText("Copied")).toBeTruthy());

      fireEvent.change(screen.getByRole("combobox", { name: "Activity sort order" }), { target: { value: "oldest" } });
      const rows = Array.from(list.querySelectorAll("li"));
      expect(rows[0].textContent).toContain("tx-old");
      expect(rows[1].textContent).toContain("tx-new");
      expect(within(rows[1]).getByText("Copied")).toBeTruthy();
      expect(writeText).toHaveBeenCalledWith("tx-new");
    } finally {
      if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
      else delete navigator.clipboard;
    }
  });

  test("paginates the unified timeline as one combined collection", () => {
    const transactions = Array.from({ length: 6 }, (_, index) => ({
      id: `tx-${index + 1}`,
      from: `sender-${index + 1}`,
      to: "receiver",
      amount: 1,
      token: "ETH",
      time: `2026-01-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
    }));
    const intents = Array.from({ length: 6 }, (_, index) => ({
      id: `intent-${index + 1}`,
      maker: `maker-${index + 1}`,
      amount: 1,
      from_asset: "ETH",
      to_asset: "XAN",
      time: `2026-02-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
    }));
    render(<ActivityHistory transactions={transactions} intents={intents} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Activity type" }), { target: { value: "timeline" } });
    const list = screen.getByRole("list", { name: "Unified activity" });
    expect(list.querySelectorAll("li")).toHaveLength(10);
    fireEvent.click(screen.getByRole("button", { name: "Next activity page" }));
    expect(list.querySelectorAll("li")).toHaveLength(2);
  });

  test("resets activity filters and pagination when the selected account changes", () => {
    const { rerender } = render(
      <ActivityHistory
        accountId="alice"
        transactions={[
          { id: "alice-1", from: "alice", to: "bob", amount: 1, token: "ETH", status: "confirmed" },
          { id: "alice-2", from: "alice", to: "carol", amount: 2, token: "ETH", status: "pending" },
        ]}
        intents={[]}
      />
    );
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "alice" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Activity type" }), { target: { value: "transfers" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Activity status" }), { target: { value: "confirmed" } });

    rerender(
      <ActivityHistory
        accountId="bob"
        transactions={[{ id: "bob-1", from: "bob", to: "alice", amount: 3, token: "ETH", status: "pending" }]}
        intents={[]}
      />
    );
    expect(screen.getByRole("searchbox").value).toBe("");
    expect(screen.getByRole("combobox", { name: "Activity type" }).value).toBe("all");
    expect(screen.getByRole("combobox", { name: "Activity status" }).value).toBe("all");
    expect(screen.getByRole("combobox", { name: "Transfer direction" }).value).toBe("all");
    expect(screen.getByText("bob → alice")).toBeTruthy();
  });

  test("clears search, type, status, sort and date filters together", () => {
    render(
      <ActivityHistory
        transactions={[{ id: "tx-1", from: "alice", to: "bob", amount: 1, token: "ETH", status: "confirmed", time: "2026-01-01T00:00:00Z" }]}
        intents={[{ id: "intent-1", maker: "alice", amount: 1, from_asset: "ETH", to_asset: "XAN", status: "pending" }]}
      />
    );
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "alice" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Activity type" }), { target: { value: "transfers" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Activity status" }), { target: { value: "confirmed" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Transfer direction" }), { target: { value: "sent" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Activity sort order" }), { target: { value: "oldest" } });
    fireEvent.change(screen.getByLabelText("Activity start date"), { target: { value: "2026-01-01" } });
    expect(screen.getByRole("button", { name: "Clear all filters" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clear all filters" }));
    expect(screen.getByRole("searchbox").value).toBe("");
    expect(screen.getByRole("combobox", { name: "Activity type" }).value).toBe("all");
    expect(screen.getByRole("combobox", { name: "Activity status" }).value).toBe("all");
    expect(screen.getByRole("combobox", { name: "Activity sort order" }).value).toBe("newest");
    expect(screen.getByLabelText("Activity start date").value).toBe("");
    expect(screen.getByLabelText("Activity end date").value).toBe("");
    expect(screen.queryByRole("button", { name: "Clear all filters" })).toBeNull();
  });

  test("paginates transfers and intents independently", () => {
    const transactions = Array.from({ length: 12 }, (_, index) => ({
      id: `tx-${index + 1}`,
      from: `sender-${index + 1}`,
      to: "receiver",
      amount: 1,
      token: "ETH",
    }));
    const intents = Array.from({ length: 12 }, (_, index) => ({
      id: `intent-${index + 1}`,
      maker: `maker-${index + 1}`,
      amount: 1,
      from_asset: "ETH",
      to_asset: "XAN",
    }));
    render(<ActivityHistory transactions={transactions} intents={intents} />);
    const transferList = screen.getByRole("list", { name: "Transfers" });
    const intentList = screen.getByRole("list", { name: "Intents" });
    expect(transferList.querySelectorAll("li")).toHaveLength(10);
    expect(intentList.querySelectorAll("li")).toHaveLength(10);

    fireEvent.click(screen.getByRole("button", { name: "Next transfers page" }));
    expect(transferList.querySelectorAll("li")).toHaveLength(2);
    expect(transferList.textContent).toContain("sender-11");
    expect(intentList.querySelectorAll("li")).toHaveLength(10);
    fireEvent.click(screen.getByRole("button", { name: "Next intents page" }));
    expect(intentList.querySelectorAll("li")).toHaveLength(2);
    expect(intentList.textContent).toContain("maker-11");
  });

  test("resets pagination when the search filter changes and supports larger pages", () => {
    const transactions = Array.from({ length: 12 }, (_, index) => ({
      id: `tx-${index + 1}`,
      from: `sender-${index + 1}`,
      to: "receiver",
      amount: 1,
      token: "ETH",
    }));
    render(<ActivityHistory transactions={transactions} intents={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Next transfers page" }));
    expect(screen.getByText("sender-11 → receiver")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "sender-1" } });
    expect(screen.getByText("sender-1 → receiver")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Previous transfers page" })).toBeNull();
    fireEvent.change(screen.getByRole("combobox", { name: "Activity page size" }), { target: { value: "20" } });
    expect(screen.getByRole("list", { name: "Transfers" }).querySelectorAll("li")).toHaveLength(4);
  });

  test("filters transfers and intents by backend-reported status", () => {
    render(
      <ActivityHistory
        transactions={[
          { id: "tx-confirmed", from: "alice", to: "bob", amount: 1, token: "ETH", status: "confirmed" },
          { id: "tx-pending", from: "carol", to: "dave", amount: 2, token: "ETH", status: "pending" },
        ]}
        intents={[
          { id: "intent-pending", maker: "alice", amount: 1, from_asset: "ETH", to_asset: "XAN", status: "pending" },
        ]}
      />
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Activity status" }), { target: { value: "confirmed" } });
    expect(screen.getByText("alice → bob")).toBeTruthy();
    expect(screen.queryByText("carol → dave")).toBeNull();
    expect(screen.queryByText("alice wants to swap 1 ETH → XAN")).toBeNull();
  });

  test("offers a no-status filter only when records omit backend status", () => {
    render(
      <ActivityHistory
        transactions={[
          { id: "tx-unreported", from: "alice", to: "bob", amount: 1, token: "ETH" },
          { id: "tx-reported", from: "carol", to: "dave", amount: 2, token: "ETH", status: "pending" },
        ]}
        intents={[]}
      />
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Activity status" }), { target: { value: "__missing_status__" } });
    expect(screen.getByText("alice → bob")).toBeTruthy();
    expect(screen.queryByText("carol → dave")).toBeNull();
  });

  test("renders backend-provided intent status and valid timestamps", () => {
    const { container } = render(
      <ActivityHistory
        transactions={[{ id: "tx-time", from: "alice", to: "bob", amount: 1, token: "ETH", time: "2026-12-22T12:00:00.000Z", type: "send" }]}
        intents={[{ id: "intent-time", maker: "alice", amount: 2, from_asset: "ETH", to_asset: "XAN", status: "pending", time: "2026-12-22T12:05:00.000Z" }]}
      />
    );
    expect(screen.getByText("send")).toBeTruthy();
    expect(screen.getByText("Status: pending")).toBeTruthy();
    expect(container.querySelectorAll("time").length).toBe(2);
  });

  test("shows transaction status and falls back to backend timestamp fields", () => {
    const { container } = render(
      <ActivityHistory
        transactions={[{ id: "tx-fallback", from: "alice", to: "bob", amount: 1, token: "ETH", time: "invalid", created_at: "2026-12-20T10:00:00Z", status: "confirmed" }]}
        intents={[{ id: "intent-fallback", maker: "alice", amount: 1, from_asset: "ETH", to_asset: "XAN", ts: "2026-12-20T11:00:00Z" }]}
      />
    );
    expect(screen.getByText("Status: confirmed")).toBeTruthy();
    expect(container.querySelectorAll("time")).toHaveLength(2);
    expect(container.querySelector('time[datetime="2026-12-20T10:00:00Z"]')).toBeTruthy();
    expect(container.querySelector('time[datetime="2026-12-20T11:00:00Z"]')).toBeTruthy();
  });

  test("omits malformed timestamps and absent status fields", () => {
    const { container } = render(
      <ActivityHistory
        transactions={[{ id: "tx-invalid", from: "alice", to: "bob", amount: 1, token: "ETH", time: "not-a-date" }]}
        intents={[{ id: "intent-no-status", maker: "alice", amount: 1, from_asset: "ETH", to_asset: "XAN" }]}
      />
    );
    expect(container.querySelectorAll("time").length).toBe(0);
    expect(screen.queryByText(/Status:/)).toBeNull();
  });

  test("shows live counts for each status and missing-status records", () => {
    const { rerender } = render(
      <ActivityHistory
        transactions={[
          { id: "tx-confirmed", from: "alice", to: "bob", amount: 1, token: "ETH", status: "confirmed" },
          { id: "tx-pending", from: "carol", to: "dave", amount: 2, token: "ETH", status: "pending" },
          { id: "tx-missing", from: "erin", to: "frank", amount: 3, token: "ETH" },
        ]}
        intents={[
          { id: "intent-confirmed", maker: "alice", amount: 1, from_asset: "ETH", to_asset: "XAN", status: "confirmed" },
          { id: "intent-missing", maker: "bob", amount: 1, from_asset: "ETH", to_asset: "XAN", status: "" },
        ]}
      />
    );
    const statusFilter = screen.getByRole("combobox", { name: "Activity status" });
    expect(Array.from(statusFilter.options).map((option) => option.textContent)).toEqual([
      "All statuses (5)",
      "confirmed (2)",
      "pending (1)",
      "No status reported (2)",
    ]);

    rerender(
      <ActivityHistory
        transactions={[{ id: "tx-new", from: "alice", to: "bob", amount: 1, token: "ETH", status: "settled" }]}
        intents={[]}
      />
    );
    expect(Array.from(statusFilter.options).map((option) => option.textContent)).toEqual([
      "All statuses (1)",
      "settled (1)",
    ]);
  });

  test("clears an export error when the selected account changes", () => {
    downloadActivityCsv.mockImplementationOnce(() => { throw new Error("Export failed"); });
    const { rerender } = render(
      <ActivityHistory
        accountId="alice"
        transactions={[{ id: "alice-tx", from: "alice", to: "bob", amount: 1, token: "ETH" }]}
        intents={[]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Export all filtered activity (CSV)" }));
    expect(screen.getByRole("alert").textContent).toContain("Export failed");

    rerender(
      <ActivityHistory
        accountId="bob"
        transactions={[]}
        intents={[]}
      />
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });


  test("ignores deeply nested malformed fields when building searchable activity text", () => {
    let nestedValue = "deep-search-value";
    for (let index = 0; index < 20000; index += 1) {
      nestedValue = { child: nestedValue };
    }
    render(
      <ActivityHistory
        transactions={[{
          id: "tx-deep",
          from: "alice",
          to: "bob",
          amount: 1,
          token: "ETH",
          metadata: nestedValue,
        }]}
        intents={[]}
      />
    );
    expect(screen.getByText("alice → bob")).toBeTruthy();
    expect(screen.getByRole("searchbox")).toBeTruthy();
  });


  test("bounds activity search work for unusually large scalar fields", () => {
    const oversizedMetadata = "x".repeat(1000000);
    render(
      <ActivityHistory
        transactions={[{
          id: "tx-large",
          from: "alice",
          to: "bob",
          amount: 1,
          token: "ETH",
          metadata: oversizedMetadata,
        }]}
        intents={[]}
      />
    );
    const search = screen.getByRole("searchbox");
    expect(search.maxLength).toBe(256);
    fireEvent.change(search, { target: { value: "alice" } });
    expect(screen.getByText("alice → bob")).toBeTruthy();
  });


  test("does not render inherited transaction fields or identifiers", () => {
    const inheritedTransaction = Object.create({
      id: "inherited-tx-id",
      from: "alice",
      amount: "5",
      token: "ETH",
      status: "confirmed",
      time: "2026-12-27T12:00:00Z",
    });
    inheritedTransaction.to = "bob";
    render(<ActivityHistory transactions={[inheritedTransaction]} intents={[]} />);
    expect(screen.getByText("— → bob")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy Transaction ID: inherited-tx-id" })).toBeNull();
    expect(screen.queryByText("Status: confirmed")).toBeNull();
    expect(screen.queryByText("5 ETH")).toBeNull();
  });


  test("does not render retry actions when no retry handler is supplied", () => {
    render(
      <ActivityHistory
        transactions={[]}
        intents={[]}
        transactionsError="Transaction feed unavailable"
        intentsError="Intent feed unavailable"
      />
    );
    expect(screen.queryByRole("button", { name: "Retry activity loading" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Refresh activity" })).toBeNull();
  });



  test("does not execute accessor-backed metadata while searching activity", () => {
    const transaction = { id: "tx-safe", from: "alice", to: "bob", amount: 1, token: "ETH" };
    Object.defineProperty(transaction, "metadata", {
      enumerable: true,
      get() { throw new Error("metadata getter executed"); },
    });
    expect(() => render(<ActivityHistory transactions={[transaction]} intents={[]} />)).not.toThrow();
    expect(screen.getByText("alice → bob")).toBeTruthy();
  });

});
