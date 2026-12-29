/* global BigInt */
const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_INDEX = new Map(Array.from(BASE58_ALPHABET, (character, index) => [character, BigInt(index)]));

export class SolanaWalletError extends Error {
  constructor(message, code = "SOLANA_WALLET_ERROR", cause) {
    super(message);
    this.name = "SolanaWalletError";
    this.code = code;
    if (cause !== undefined) this.cause = cause;
  }
}

export function decodeBase58(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > 90) {
    throw new SolanaWalletError("Wallet returned an invalid Solana address or signature.", "INVALID_BASE58");
  }
  let decoded = 0n;
  for (const character of value) {
    const digit = BASE58_INDEX.get(character);
    if (digit === undefined) throw new SolanaWalletError("Wallet returned an invalid Solana address or signature.", "INVALID_BASE58");
    decoded = decoded * 58n + digit;
  }
  let byteLength = 0;
  for (let remaining = decoded; remaining > 0n; remaining >>= 8n) byteLength += 1;
  const leadingZeroBytes = value.match(/^1*/)[0].length;
  return { byteLength: byteLength + leadingZeroBytes, leadingZeroBytes };
}

export function normalizeSolanaAddress(value) {
  const decoded = decodeBase58(value);
  if (decoded.byteLength !== 32) {
    throw new SolanaWalletError("Wallet returned an invalid Solana public key.", "INVALID_PUBLIC_KEY");
  }
  return value;
}

function publicKeyToAddress(publicKey) {
  if (typeof publicKey === "string") return normalizeSolanaAddress(publicKey);
  if (publicKey && typeof publicKey.toBase58 === "function") {
    return normalizeSolanaAddress(publicKey.toBase58());
  }
  throw new SolanaWalletError("Wallet did not return a Solana public key.", "NO_PUBLIC_KEY");
}

function requireWalletProvider(provider) {
  if (!provider || (typeof provider.connect !== "function" &&
      typeof provider.request !== "function")) {
    throw new SolanaWalletError("A Solana wallet provider is required.", "PROVIDER_UNAVAILABLE");
  }
}

export async function connectSolanaWallet(provider) {
  requireWalletProvider(provider);
  let response;
  try {
    response = typeof provider.connect === "function"
      ? await provider.connect({ onlyIfTrusted: false })
      : await provider.request({ method: "connect" });
  } catch (error) {
    throw new SolanaWalletError(
      error && error.message ? error.message : "Solana wallet connection was rejected.",
      error && error.code === 4001 ? 4001 : "CONNECTION_FAILED",
      error
    );
  }
  const publicKey = response && response.publicKey ? response.publicKey : provider.publicKey;
  const address = publicKeyToAddress(publicKey);
  return Object.freeze({ address, publicKey });
}

export async function disconnectSolanaWallet(provider) {
  if (provider && typeof provider.disconnect === "function") {
    await provider.disconnect();
  }
}

export function formatLamports(lamports) {
  let value;
  try {
    value = typeof lamports === "bigint" ? lamports : BigInt(lamports);
  } catch (error) {
    throw new SolanaWalletError("RPC returned an invalid lamport balance.", "INVALID_BALANCE", error);
  }
  if (value < 0n) throw new SolanaWalletError("RPC returned an invalid lamport balance.", "INVALID_BALANCE");
  const padded = value.toString().padStart(10, "0");
  const whole = padded.slice(0, -9);
  const fraction = padded.slice(-9).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

export async function readSolanaBalance(connection, publicKey, commitment = "confirmed") {
  if (!connection || typeof connection.getBalance !== "function") {
    throw new SolanaWalletError("A configured Solana RPC connection is required.", "RPC_UNAVAILABLE");
  }
  publicKeyToAddress(publicKey);
  const lamports = await connection.getBalance(publicKey, commitment);
  const validLamports = typeof lamports === "bigint" ||
    (typeof lamports === "number" && Number.isSafeInteger(lamports)) ||
    (typeof lamports === "string" && /^(?:0|[1-9]\\d*)$/.test(lamports));
  if (!validLamports) {
    throw new SolanaWalletError("RPC returned an invalid or imprecise lamport balance.", "INVALID_BALANCE");
  }
  const balanceLamports = BigInt(lamports);
  return Object.freeze({
    address: publicKeyToAddress(publicKey),
    lamports: balanceLamports.toString(),
    sol: formatLamports(balanceLamports),
    commitment,
  });
}

export async function sendSolanaTransaction(provider, transaction, options = {}) {
  if (!provider || typeof provider.signAndSendTransaction !== "function") {
    throw new SolanaWalletError("Connected wallet cannot sign and submit Solana transactions.", "SIGNING_UNAVAILABLE");
  }
  if (!transaction || typeof transaction !== "object") {
    throw new SolanaWalletError("A prepared Solana transaction is required.", "INVALID_TRANSACTION");
  }
  const result = await provider.signAndSendTransaction(transaction, options);
  const signature = typeof result === "string" ? result : result && result.signature;
  if (typeof signature !== "string" || decodeBase58(signature).byteLength !== 64) {
    throw new SolanaWalletError("Wallet returned an invalid transaction signature.", "INVALID_SIGNATURE");
  }
  return Object.freeze({ signature });
}

export async function getSolanaSignatureStatus(connection, signature) {
  if (!connection || typeof connection.getSignatureStatuses !== "function") {
    throw new SolanaWalletError("A configured Solana RPC connection is required.", "RPC_UNAVAILABLE");
  }
  if (typeof signature !== "string" || decodeBase58(signature).byteLength !== 64) {
    throw new SolanaWalletError("Enter a valid Solana transaction signature.", "INVALID_SIGNATURE");
  }
  const response = await connection.getSignatureStatuses([signature], { searchTransactionHistory: true });
  const status = response && Array.isArray(response.value) ? response.value[0] : undefined;
  if (status === null || status === undefined) return Object.freeze({ state: "pending", status: null });
  if (status.err) return Object.freeze({ state: "failed", status });
  if (status.confirmationStatus === "confirmed" || status.confirmationStatus === "finalized") {
    return Object.freeze({ state: "confirmed", status });
  }
  return Object.freeze({ state: "pending", status });
}
