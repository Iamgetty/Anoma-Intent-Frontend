import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import CopyableIdentifier from "./CopyableIdentifier";

describe("CopyableIdentifier", () => {
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

  afterEach(() => {
    if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
    else delete navigator.clipboard;
  });

  test("copies a supplied identifier and reports success", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<CopyableIdentifier value="0xabc123" label="Transaction ID" />);
    expect(screen.getByLabelText("Transaction ID").textContent).toBe("0xabc123");
    fireEvent.click(screen.getByRole("button", { name: "Copy Transaction ID: 0xabc123" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("0xabc123"));
    expect((await screen.findByRole("status")).textContent).toBe("Copied");
  });

  test("shows clipboard failures without crashing", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: jest.fn().mockRejectedValue(new Error("Permission denied")) },
    });
    render(<CopyableIdentifier value="intent-9" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy Record ID: intent-9" }));
    expect((await screen.findByRole("status")).textContent).toBe("Permission denied");
  });

  test("uses a safe fallback when clipboard rejects with a non-Error value", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: jest.fn().mockRejectedValue(null) },
    });
    render(<CopyableIdentifier value="intent-10" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy Record ID: intent-10" }));
    expect((await screen.findByRole("status")).textContent).toBe("Unable to copy identifier.");
  });

  test("does not render object-valued clipboard error messages", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: jest.fn().mockRejectedValue({ message: { detail: "denied" } }) },
    });
    render(<CopyableIdentifier value="intent-11" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy Record ID: intent-11" }));
    expect((await screen.findByRole("status")).textContent).toBe("Unable to copy identifier.");
  });

  test("renders numeric identifiers as copyable strings", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<CopyableIdentifier value={12345} label="Transaction ID" />);
    expect(screen.getByLabelText("Transaction ID").textContent).toBe("12345");
    fireEvent.click(screen.getByRole("button", { name: "Copy Transaction ID: 12345" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("12345"));
  });

  test("does not render when an identifier is missing", () => {
    const { container } = render(<CopyableIdentifier value="" />);
    expect(container.firstChild).toBeNull();
  });

  test("gives copy controls a contextual accessible name", () => {
    render(<CopyableIdentifier value="intent-42" label="Intent ID" />);
    expect(screen.getByRole("button", { name: "Copy Intent ID: intent-42" })).toBeTruthy();
    expect(screen.getByText("Copy ID")).toBeTruthy();
  });


  test("disables repeated copy attempts until the clipboard request settles", async () => {
    let resolveCopy;
    const writeText = jest.fn(() => new Promise((resolve) => { resolveCopy = resolve; }));
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<CopyableIdentifier value="tx-pending" label="Transaction ID" />);
    const button = screen.getByRole("button", { name: "Copy Transaction ID: tx-pending" });
    fireEvent.click(button);
    expect(button.disabled).toBe(true);
    expect(button.textContent).toBe("Copying…");
    fireEvent.click(button);
    expect(writeText).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCopy();
    });
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Copied"));
    expect(button.disabled).toBe(false);
  });

  test("ignores a clipboard result after the identifier changes", async () => {
    let resolveCopy;
    const writeText = jest.fn(() => new Promise((resolve) => { resolveCopy = resolve; }));
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const { rerender } = render(<CopyableIdentifier value="tx-old" label="Transaction ID" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy Transaction ID: tx-old" }));

    rerender(<CopyableIdentifier value="tx-new" label="Transaction ID" />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: "Copy Transaction ID: tx-new" }).disabled).toBe(false);

    await act(async () => {
      resolveCopy();
    });
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: "Copy Transaction ID: tx-new" }).disabled).toBe(false);
  });

});
