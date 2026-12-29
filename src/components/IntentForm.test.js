import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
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
  test("explains that the demo endpoint records intents without quoting or execution", () => {
    render(<IntentForm {...props} />);
    expect(screen.getByText(/records a pending request/i)).toBeTruthy();
    expect(screen.getByText(/does not return a solver quote/i)).toBeTruthy();
  });

  test("uses a decimal text field and preserves long fractional values", () => {
    const onAmountChange = jest.fn();
    render(<IntentForm {...props} amount="1.000000000000000001" onAmountChange={onAmountChange} />);
    const amount = screen.getByRole("textbox", { name: "Intent amount" });
    expect(amount.type).toBe("text");
    expect(amount.getAttribute("inputmode")).toBe("decimal");
    expect(amount.value).toBe("1.000000000000000001");
    fireEvent.change(amount, { target: { value: "2.000000000000000001" } });
    expect(onAmountChange).toHaveBeenCalledWith("2.000000000000000001");
  });

  test("shows a USD estimate for the selected input asset", () => {
    render(<IntentForm {...props} amount="1.5" prices={{ ethereum: { usd: 2000 } }} />);
    expect(screen.getByRole("note", { name: "ETH USD estimate" }).textContent)
      .toBe("Estimated value: ≈ $3000.00 USD");
  });

  test("shows the input asset's available balance", () => {
    render(<IntentForm {...props} availableBalance="2.5" />);
    expect(screen.getByRole("note", { name: "ETH available balance" }).textContent).toBe("Available: 2.5 ETH");
  });

  test("disables submission while an intent is pending", () => {
    render(<IntentForm {...props} pending />);
    expect(screen.getByRole("button", { name: "Creating…" }).disabled).toBe(true);
    expect(screen.getByRole("textbox", { name: "Intent amount" }).disabled).toBe(true);
    expect(screen.getByRole("combobox", { name: "Input asset" }).disabled).toBe(true);
    expect(screen.getByRole("combobox", { name: "Output asset" }).disabled).toBe(true);
  });

  test("offers a balance refresh action when no refresh error is present", () => {
    const onRetryBalance = jest.fn();
    render(<IntentForm {...props} onRetryBalance={onRetryBalance} />);
    fireEvent.click(screen.getByRole("button", { name: "Refresh balance" }));
    expect(onRetryBalance).toHaveBeenCalledTimes(1);
  });

  test("blocks intent creation and offers a balance retry when the balance is stale", () => {
    const onRetryBalance = jest.fn();
    render(<IntentForm {...props} balanceError="Balance service offline" onRetryBalance={onRetryBalance} />);
    expect(screen.getByRole("button", { name: "Create Intent" }).disabled).toBe(true);
    expect(screen.getByRole("alert").textContent).toContain("The last balance may be stale.");
    fireEvent.click(screen.getByRole("button", { name: "Retry balance loading" }));
    expect(onRetryBalance).toHaveBeenCalledTimes(1);
  });

  test("announces errors and successful submission accessibly", () => {
    render(<IntentForm {...props} error="Intent rejected" successMessage="Intent submitted successfully." />);
    expect(screen.getByRole("alert").textContent).toBe("Intent rejected");
    expect(screen.getByRole("status").textContent).toBe("Intent submitted successfully.");
  });

  test("associates the intent amount with its available-balance description", () => {
    render(<IntentForm {...props} availableBalance="3" />);
    const amount = screen.getByRole("textbox", { name: "Intent amount" });
    expect(amount.getAttribute("aria-describedby")).toBe("intent-available-balance");
    expect(document.getElementById("intent-available-balance").textContent).toBe("Available: 3 ETH");
  });


  test("does not render a retry action without a balance refresh handler", () => {
    render(<IntentForm {...props} balanceError="Balance service offline" />);
    expect(screen.queryByRole("button", { name: "Retry balance loading" })).toBeNull();
  });
});
