import { Connection } from "@solana/web3.js";

const RPC_ENDPOINTS = Object.freeze({
  "mainnet-beta": "https://api.mainnet-beta.solana.com",
  devnet: "https://api.devnet.solana.com",
  testnet: "https://api.testnet.solana.com",
});

export function normalizeSolanaNetwork(value) {
  const network = typeof value === "string" ? value.toLowerCase() : "";
  if (network === "mainnet" || network === "mainnet-beta") return "mainnet-beta";
  if (network === "devnet") return "devnet";
  if (network === "testnet") return "testnet";
  throw new Error("Unsupported Solana network. Choose mainnet-beta, devnet or testnet.");
}

export function getSolanaRpcUrl(network) {
  const normalizedNetwork = normalizeSolanaNetwork(network);
  const configured = normalizedNetwork === "devnet"
    ? process.env.REACT_APP_SOLANA_DEVNET_RPC_URL
    : normalizedNetwork === "testnet"
      ? process.env.REACT_APP_SOLANA_TESTNET_RPC_URL
      : process.env.REACT_APP_SOLANA_MAINNET_RPC_URL || process.env.REACT_APP_SOLANA_RPC_URL;
  if (configured) {
    let parsed;
    try {
      parsed = new URL(configured);
    } catch {
      throw new Error("REACT_APP_SOLANA_RPC_URL must be a valid absolute URL.");
    }
    const localHost = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" || parsed.hostname === "[::1]";
    if (!["https:", "http:"].includes(parsed.protocol) || (parsed.protocol === "http:" && !localHost) ||
        parsed.username || parsed.password || parsed.hash) {
      throw new Error("Solana RPC URL must use HTTPS and must not contain embedded credentials or a fragment.");
    }
    return parsed.toString();
  }
  return RPC_ENDPOINTS[normalizedNetwork];
}

export function createSolanaConnection(network) {
  return new Connection(getSolanaRpcUrl(network), "confirmed");
}
