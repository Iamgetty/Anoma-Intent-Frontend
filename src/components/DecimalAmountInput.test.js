import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import DecimalAmountInput from "./DecimalAmountInput";

describe("DecimalAmountInput", () => {
  test("uses a text field with decimal keyboard hint and preserves the exact string", () => {
    const onChange = jest.fn();
    render(<DecimalAmountInput label="Amount" value="0.00000001" onChange={onChange} />);
    const input = screen.getByRole("textbox", { name: "Amount" });
    expect(input.type).toBe("text");
    expect(input.getAttribute("inputmode")).toBe("decimal");
    expect(input.maxLength).toBe(1024);
    expect(input.value).toBe("0.00000001");
    fireEvent.change(input, { target: { value: "1.000000000000000001" } });
    expect(onChange).toHaveBeenCalledWith("1.000000000000000001");
  });

  test("supports disabling the field while a wallet action is pending", () => {
    render(<DecimalAmountInput label="Locked amount" value="1" onChange={() => {}} disabled />);
    expect(screen.getByRole("textbox", { name: "Locked amount" }).disabled).toBe(true);
  });

  test("supports optional fields when the caller explicitly opts out", () => {
    render(<DecimalAmountInput label="Optional amount" value="" onChange={() => {}} required={false} />);
    expect(screen.getByRole("textbox", { name: "Optional amount" }).required).toBe(false);
  });
});
