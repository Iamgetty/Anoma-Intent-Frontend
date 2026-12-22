import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ActivityHistory from "./ActivityHistory";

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
});
