import React from "react";
import { render, screen } from "@testing-library/react";
import IntentForm from "./IntentForm";

const props = {
  amount: "1",
  onAmountChange: jest.fn(),
  fromAsset: "ETH",
  onFromAssetChange: jest.fn(),
  toAsset: "XAN",
  onToAssetChange: jest.fn(),
  tokenSymbols: ["ETH", "XAN"],
  onSubmit: jest.fn(),
};

describe("IntentForm", () => {
  test("disables submission while an intent is pending", () => {
    render(<IntentForm {...props} pending />);
    expect(screen.getByRole("button", { name: "Creating…" }).disabled).toBe(true);
  });

  test("announces errors and successful submission accessibly", () => {
    render(<IntentForm {...props} error="Intent rejected" successMessage="Intent submitted successfully." />);
    expect(screen.getByRole("alert").textContent).toBe("Intent rejected");
    expect(screen.getByRole("status").textContent).toBe("Intent submitted successfully.");
  });
});
