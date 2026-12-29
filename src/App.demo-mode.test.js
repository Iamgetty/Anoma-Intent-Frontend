import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { getBalance, getIntents, getPrices, getTransactions } from "./api/client";

jest.mock("./api/client", () => ({
  getBalance: jest.fn(),
  getIntents: jest.fn(),
  getPrices: jest.fn(),
  getTransactions: jest.fn(),
  sendTransaction: jest.fn(),
  submitIntent: jest.fn(),
}));

describe("demo wallet transparency", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getBalance.mockResolvedValue({ user: "alice", balances: {} });
    getIntents.mockResolvedValue([]);
    getPrices.mockResolvedValue({});
    getTransactions.mockResolvedValue([]);
  });

  test("discloses simulated wallet behavior without exposing demo funding", async () => {
    render(<App />);
    expect(screen.getAllByRole("status")[0].textContent).toContain(
      "DEMO MODE — balances, transfers and intents are simulated. No real assets are held."
    );
    expect(screen.getByRole("button", { name: "Copy account ID" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Request demo funds" })).toBeNull();
    await waitFor(() => expect(getBalance).toHaveBeenCalledTimes(1));
  });
});
