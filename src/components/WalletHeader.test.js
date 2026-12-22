import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import WalletHeader from "./WalletHeader";

describe("WalletHeader", () => {
  test("delegates account selection and copy actions", () => {
    const onUserChange = jest.fn();
    const onCopy = jest.fn();
    render(<WalletHeader user="alice" onUserChange={onUserChange} onCopy={onCopy} />);
    fireEvent.change(screen.getByLabelText("Account ID"), { target: { value: "bob" } });
    fireEvent.click(screen.getByRole("button", { name: "Copy account ID" }));
    expect(onUserChange).toHaveBeenCalledWith("bob");
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  test("disables copy while pending and announces copy results", () => {
    const { rerender } = render(
      <WalletHeader user="alice" onUserChange={jest.fn()} onCopy={jest.fn()} copyPending />
    );
    expect(screen.getByRole("button", { name: "Copying…" }).disabled).toBe(true);
    rerender(
      <WalletHeader user="alice" onUserChange={jest.fn()} onCopy={jest.fn()} copySuccess="Account ID copied." />
    );
    expect(screen.getByRole("status").textContent).toBe("Account ID copied.");
    rerender(
      <WalletHeader user="alice" onUserChange={jest.fn()} onCopy={jest.fn()} copyError="Clipboard unavailable" />
    );
    expect(screen.getByRole("alert").textContent).toBe("Clipboard unavailable");
  });
});
