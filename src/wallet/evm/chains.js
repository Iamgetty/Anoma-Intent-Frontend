/* global BigInt */
const definitions = [
  { chainId: 1, name: "Ethereum", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, explorerUrl: "https://etherscan.io" },
  { chainId: 56, name: "BNB Chain", nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 }, explorerUrl: "https://bscscan.com" },
  { chainId: 137, name: "Polygon", nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 }, explorerUrl: "https://polygonscan.com" },
  { chainId: 42161, name: "Arbitrum One", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, explorerUrl: "https://arbiscan.io" },
  { chainId: 10, name: "Optimism", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, explorerUrl: "https://optimistic.etherscan.io" },
  { chainId: 8453, name: "Base", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, explorerUrl: "https://basescan.org" },
  { chainId: 43114, name: "Avalanche C-Chain", nativeCurrency: { name: "Avalanche", symbol: "AVAX", decimals: 18 }, explorerUrl: "https://snowtrace.io" },
  { chainId: 100, name: "Gnosis", nativeCurrency: { name: "xDAI", symbol: "xDAI", decimals: 18 }, explorerUrl: "https://gnosisscan.io" },
  { chainId: 59144, name: "Linea", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, explorerUrl: "https://lineascan.build" },
  { chainId: 324, name: "zkSync Era", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, explorerUrl: "https://explorer.zksync.io" },
  { chainId: 534352, name: "Scroll", nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, explorerUrl: "https://scrollscan.com" },
  { chainId: 5000, name: "Mantle", nativeCurrency: { name: "MNT", symbol: "MNT", decimals: 18 }, explorerUrl: "https://mantlescan.xyz" },
];

export const EVM_CHAINS = Object.freeze(definitions.map((chain) => Object.freeze({
  ...chain,
  chainIdHex: `0x${chain.chainId.toString(16)}`,
  nativeCurrency: Object.freeze({ ...chain.nativeCurrency }),
})));

const CHAINS_BY_ID = new Map(EVM_CHAINS.map((chain) => [chain.chainId, chain]));

export function getEvmChain(chainId) {
  let normalizedId;
  try {
    if (typeof chainId === "number" && Number.isSafeInteger(chainId) && chainId > 0) {
      normalizedId = chainId;
    } else if (typeof chainId === "string" && /^(?:0x[0-9a-f]+|[1-9][0-9]*)$/i.test(chainId)) {
      const parsed = BigInt(chainId);
      if (parsed > 0n && parsed <= BigInt(Number.MAX_SAFE_INTEGER)) normalizedId = Number(parsed);
    }
  } catch {
    normalizedId = undefined;
  }
  return normalizedId ? CHAINS_BY_ID.get(normalizedId) || null : null;
}
