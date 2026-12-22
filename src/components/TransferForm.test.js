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
});
