import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import TransferForm from "./TransferForm";
import IntentForm from "./IntentForm";

const tokenSymbols = ["ETH", "XAN"];

describe("wallet action forms", () => {
  test("transfer form exposes labeled fields and delegates changes/submission", () => {
    const onRecipientChange = jest.fn();
    const onTokenChange = jest.fn();
    const onAmountChange = jest.fn();
    const onSubmit = jest.fn((event) => event.preventDefault());
    render(
      <TransferForm
        recipient="bob"
        onRecipientChange={onRecipientChange}
        token="ETH"
        onTokenChange={onTokenChange}
        amount="1"
        onAmountChange={onAmountChange}
        tokenSymbols={tokenSymbols}
        onSubmit={onSubmit}
      />
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Recipient account ID" }), {
      target: { value: "carol" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Transfer asset" }), {
      target: { value: "XAN" },
    });
    fireEvent.change(screen.getByRole("spinbutton", { name: "Transfer amount" }), {
      target: { value: "2.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onRecipientChange).toHaveBeenCalledWith("carol");
    expect(onTokenChange).toHaveBeenCalledWith("XAN");
    expect(onAmountChange).toHaveBeenCalledWith("2.5");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("intent form exposes separately labeled assets and delegates changes", () => {
    const onFromAssetChange = jest.fn();
    const onToAssetChange = jest.fn();
    const onSubmit = jest.fn((event) => event.preventDefault());
    render(
      <IntentForm
        amount="1"
        onAmountChange={jest.fn()}
        fromAsset="ETH"
        onFromAssetChange={onFromAssetChange}
        toAsset="XAN"
        onToAssetChange={onToAssetChange}
        tokenSymbols={tokenSymbols}
        onSubmit={onSubmit}
      />
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Input asset" }), {
      target: { value: "XAN" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Output asset" }), {
      target: { value: "ETH" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Intent" }));
    expect(onFromAssetChange).toHaveBeenCalledWith("XAN");
    expect(onToAssetChange).toHaveBeenCalledWith("ETH");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
