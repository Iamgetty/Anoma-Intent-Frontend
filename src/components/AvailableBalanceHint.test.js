import React from "react";
import { render, screen } from "@testing-library/react";
import AvailableBalanceHint from "./AvailableBalanceHint";

describe("AvailableBalanceHint", () => {
  test("renders an exact available balance", () => {
    render(<AvailableBalanceHint asset="ETH" amount="9007199254740993.123456789" />);
    expect(screen.getByRole("note", { name: "ETH available balance" }).textContent)
      .toBe("Available: 9007199254740993.123456789 ETH");
  });

  test("renders zero as a valid available balance", () => {
    render(<AvailableBalanceHint asset="USDC" amount="0.000" />);
    expect(screen.getByRole("note").textContent).toBe("Available: 0 USDC");
  });

  test("does not present malformed, negative or missing values as available", () => {
    const { rerender } = render(<AvailableBalanceHint asset="ETH" amount="1e9" />);
    expect(screen.getByRole("note").textContent).toBe("Available ETH balance unavailable");
    rerender(<AvailableBalanceHint asset="ETH" amount="-1" />);
    expect(screen.getByRole("note").textContent).toBe("Available ETH balance unavailable");
    rerender(<AvailableBalanceHint asset="ETH" amount={null} />);
    expect(screen.getByRole("note").textContent).toBe("Available ETH balance unavailable");
  });
});
