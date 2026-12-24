import React from "react";
import { render, screen } from "@testing-library/react";
import EstimatedUsdHint from "./EstimatedUsdHint";

describe("EstimatedUsdHint", () => {
  test("shows an estimate from a supplied market quote", () => {
    render(<EstimatedUsdHint amount="2.5" asset="ETH" prices={{ ethereum: { usd: 3000 } }} />);
    expect(screen.getByRole("note", { name: "ETH USD estimate" }).textContent)
      .toBe("Estimated value: ≈ $7500.00 USD");
  });

  test("announces estimate changes politely to assistive technology", () => {
    render(<EstimatedUsdHint amount="1" asset="ETH" prices={{ ethereum: { usd: 10 } }} />);
    const hint = screen.getByRole("note", { name: "ETH USD estimate" });
    expect(hint.getAttribute("aria-live")).toBe("polite");
    expect(hint.getAttribute("aria-atomic")).toBe("true");
  });

  test("does not invent an estimate when the quote is unavailable", () => {
    render(<EstimatedUsdHint amount="1" asset="XAN" prices={{}} />);
    expect(screen.getByRole("note").textContent).toBe("USD estimate unavailable");
  });

  test("does not show an estimate before an amount is entered", () => {
    const { container } = render(<EstimatedUsdHint amount="" asset="ETH" prices={{ ethereum: { usd: 3000 } }} />);
    expect(container.firstChild).toBeNull();
  });
});
