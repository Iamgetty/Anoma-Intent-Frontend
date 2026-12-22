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

  test("renders an accessible wallet tablist and delegates selected tabs", () => {
    const onTabChange = jest.fn();
    render(<WalletNavigation activeTab="home" onTabChange={onTabChange} />);
    expect(screen.getByRole("navigation", { name: "Wallet sections" })).toBeTruthy();
    expect(screen.getByRole("tablist", { name: "Wallet sections" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "HOME" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tab", { name: "HOME" }).tabIndex).toBe(0);
    expect(screen.getByRole("tab", { name: "SEND" }).tabIndex).toBe(-1);
    fireEvent.click(screen.getByRole("tab", { name: "SEND" }));
    expect(onTabChange).toHaveBeenCalledWith("send");
  });

  test("supports arrow-key navigation with wrapping and focus movement", () => {
    const onTabChange = jest.fn();
    render(<WalletNavigation activeTab="home" onTabChange={onTabChange} />);
    const homeTab = screen.getByRole("tab", { name: "HOME" });
    fireEvent.keyDown(homeTab, { key: "ArrowRight" });
    expect(onTabChange).toHaveBeenLastCalledWith("send");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "SEND" }));

    fireEvent.keyDown(screen.getByRole("tab", { name: "SEND" }), { key: "ArrowLeft" });
    expect(onTabChange).toHaveBeenLastCalledWith("home");
    expect(document.activeElement).toBe(homeTab);
  });

  test("supports Home and End shortcuts for the first and last wallet tabs", () => {
    const onTabChange = jest.fn();
    render(<WalletNavigation activeTab="send" onTabChange={onTabChange} />);
    fireEvent.keyDown(screen.getByRole("tab", { name: "SEND" }), { key: "End" });
    expect(onTabChange).toHaveBeenLastCalledWith("history");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "HISTORY" }));
    fireEvent.keyDown(screen.getByRole("tab", { name: "HISTORY" }), { key: "Home" });
    expect(onTabChange).toHaveBeenLastCalledWith("home");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "HOME" }));
  });
});
