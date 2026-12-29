import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import TransferForm from "./TransferForm";

const props = {
  recipient: "bob",
  onRecipientChange: jest.fn(),
  token: "ETH",
  onTokenChange: jest.fn(),
  amount: "1",
  onAmountChange: jest.fn(),
  tokenSymbols: ["ETH", "USDC"],
  onSubmit: jest.fn((event) => event.preventDefault()),
};

describe("TransferForm", () => {
  test("disables submission while a transfer is pending", () => {
    render(<TransferForm {...props} pending />);
    expect(screen.getByRole("button", { name: "Sending…" }).disabled).toBe(true);
    expect(screen.getByLabelText("Recipient account ID").disabled).toBe(true);
    expect(screen.getByRole("combobox", { name: "Transfer asset" }).disabled).toBe(true);
    expect(screen.getByRole("textbox", { name: "Transfer amount" }).disabled).toBe(true);
  });

  test("offers a balance refresh action when no refresh error is present", () => {
    const onRetryBalance = jest.fn();
    render(<TransferForm {...props} onRetryBalance={onRetryBalance} />);
    fireEvent.click(screen.getByRole("button", { name: "Refresh balance" }));
    expect(onRetryBalance).toHaveBeenCalledTimes(1);
  });

  test("blocks sending and offers a balance retry when the balance is stale", () => {
    const onRetryBalance = jest.fn();
    render(<TransferForm {...props} balanceError="Balance service offline" onRetryBalance={onRetryBalance} />);
    expect(screen.getByRole("button", { name: "Send" }).disabled).toBe(true);
    expect(screen.getByRole("alert").textContent).toContain("The last balance may be stale.");
    fireEvent.click(screen.getByRole("button", { name: "Retry balance loading" }));
    expect(onRetryBalance).toHaveBeenCalledTimes(1);
  });

  test("announces errors and successful submission accessibly", () => {
    render(<TransferForm {...props} error="Transfer rejected" successMessage="Transfer submitted successfully." />);
    expect(screen.getByRole("alert").textContent).toBe("Transfer rejected");
    expect(screen.getByRole("status").textContent).toBe("Transfer submitted successfully.");
  });

  test("uses a decimal text field without browser numeric coercion", () => {
    render(<TransferForm {...props} amount="0.00000001" />);
    const amount = screen.getByRole("textbox", { name: "Transfer amount" });
    expect(amount.type).toBe("text");
    expect(amount.getAttribute("inputmode")).toBe("decimal");
    expect(amount.value).toBe("0.00000001");
  });

  test("shows a USD estimate when a market quote is available", () => {
    render(<TransferForm {...props} amount="2" prices={{ ethereum: { usd: 3000 } }} />);
    expect(screen.getByRole("note", { name: "ETH USD estimate" }).textContent)
      .toBe("Estimated value: ≈ $6000.00 USD");
  });

  test("shows the selected transfer asset's exact available balance", () => {
    render(<TransferForm {...props} availableBalance="1.000000000000000001" balanceAsset="ETH" />);
    expect(screen.getByRole("note", { name: "ETH available balance" }).textContent)
      .toBe("Available: 1.000000000000000001 ETH");
  });

  test("submits through the supplied handler", () => {
    render(<TransferForm {...props} />);
    fireEvent.submit(screen.getByRole("form", { name: "Send Tokens" }));
    expect(props.onSubmit).toHaveBeenCalledTimes(1);
  });

  test("associates the transfer amount with its available-balance description", () => {
    render(<TransferForm {...props} availableBalance="2.5" />);
    const amount = screen.getByRole("textbox", { name: "Transfer amount" });
    expect(amount.getAttribute("aria-describedby")).toBe("transfer-available-balance");
    expect(document.getElementById("transfer-available-balance").textContent).toBe("Available: 2.5 ETH");
  });


  test("does not render a retry action without a balance refresh handler", () => {
    render(<TransferForm {...props} balanceError="Balance service offline" />);
    expect(screen.queryByRole("button", { name: "Retry balance loading" })).toBeNull();
  });
});
