import { createPortfolioCsv } from "./portfolioExport";

describe("createPortfolioCsv", () => {
  test("exports exact balances, prices and values", () => {
    const csv = createPortfolioCsv([
      { symbol: "ETH", amount: "1.000000000000000001", priceUsd: 3000, valueUsd: "3000.000000000000003" },
    ]);
    expect(csv.split("\r\n")).toEqual([
      '"asset","asset_name","balance","price_usd","value_usd","allocation_percent","valuation_status"',
      '"ETH","Ethereum","1.000000000000000001","3000","3000.000000000000003","","priced"',
    ]);
  });

  test("marks unpriced and invalid assets without fabricating values", () => {
    const csv = createPortfolioCsv([
      { symbol: "XAN", amount: "100", priceUsd: null, valueUsd: null },
      { symbol: "BAD", amount: null, priceUsd: null, valueUsd: null },
    ]);
    expect(csv).toContain('"XAN","Anoma","100","","","","price_unavailable"');
    expect(csv).toContain('"BAD","","","","","","invalid_balance"');
  });

  test("neutralizes formula-like asset symbols and handles empty input", () => {
    expect(createPortfolioCsv([{ symbol: "=CMD", amount: "1", priceUsd: 1, valueUsd: "1" }]))
      .toContain('"\'=CMD","","1","1","1","","priced"');
    expect(createPortfolioCsv([]).split("\r\n")).toHaveLength(1);
    expect(createPortfolioCsv(null).split("\r\n")).toHaveLength(1);
  });


  test("does not execute accessor-backed portfolio fields while exporting", () => {
    const asset = { symbol: "ETH", amount: "1", priceUsd: "2", valueUsd: "2" };
    Object.defineProperty(asset, "amount", {
      enumerable: true,
      get() { throw new Error("amount getter executed"); },
    });
    expect(() => createPortfolioCsv([asset])).not.toThrow();
    const csv = createPortfolioCsv([asset]);
    expect(csv).toContain('"ETH","Ethereum","","2","2"');
    expect(csv).toContain('"invalid_balance"');
  });

});
