import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import WalletHeader from "./WalletHeader";
import WalletNavigation from "./WalletNavigation";

describe("wallet shell components", () => {
  test("renders the demo disclosure and delegates account actions", () => {
    const onUserChange = jest.fn();
    const onCopy = jest.fn();
    render(<WalletHeader user="alice" onUserChange={onUserChange} onCopy={onCopy} />);
    expect(screen.getByRole("status").textContent).toContain("No real assets are held.");
    fireEvent.change(screen.getByRole("combobox", { name: "Account ID" }), {
      target: { value: "bob" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Copy account ID" }));
    expect(onUserChange).toHaveBeenCalledWith("bob");
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  test("renders wallet navigation and delegates selected tabs", () => {
    const onTabChange = jest.fn();
    render(<WalletNavigation activeTab="home" onTabChange={onTabChange} />);
    expect(screen.getByRole("navigation", { name: "Wallet sections" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "SEND" }));
    expect(onTabChange).toHaveBeenCalledWith("send");
    expect(screen.getByRole("button", { name: "HOME" }).getAttribute("aria-current")).toBe("page");
  });
});
