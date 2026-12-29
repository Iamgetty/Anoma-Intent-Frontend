import React from "react";
import { render, screen } from "@testing-library/react";
import App from "./App";

describe("production wallet surface", () => {
  test("contains no demo ledger, sample accounts or simulated funding controls", () => {
    render(<App />);
    expect(screen.queryByText(/demo mode|demo ledger|simulated|alice|bob/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /request demo funds|faucet/i })).toBeNull();
    expect(screen.getByRole("heading", { name: "EVM wallet" })).toBeTruthy();
  });
});
