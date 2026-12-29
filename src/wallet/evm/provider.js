/* global BigInt */
import { getEvmChain } from "./chains";

const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;
const HASH_PATTERN = /^0x[0-9a-fA-F]{64}$/;
const MAX_AMOUNT_LENGTH = 128;
const MAX_UINT256 = (1n << 256n) - 1n;

function ownDataValue(record, field) {
  if (!record || typeof record !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, field);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

export class EvmWalletError extends Error {
  constructor(message, code = "EVM_WALLET_ERROR", cause) {
    super(message);
    this.name = "EvmWalletError";
    this.code = code;
    if (cause !== undefined) this.cause = cause;
  }
}

function requireProvider(provider) {
  if (!provider || typeof provider.request !== "function") {
    throw new EvmWalletError("An EIP-1193 wallet provider is required.", "PROVIDER_UNAVAILABLE");
  }
}

export function normalizeEvmAddress(value) {
  if (typeof value !== "string" || !ADDRESS_PATTERN.test(value)) {
    throw new EvmWalletError("Enter a valid EVM wallet address.", "INVALID_ADDRESS");
  }
  return value;
}

function walletHasAccount(accounts, expectedAddress) {
  if (!Array.isArray(accounts)) return false;
  return accounts.some((account) =>
    typeof account === "string" && account.toLowerCase() === expectedAddress.toLowerCase()
  );
}

function normalizeChainId(value) {
  if (typeof value !== "string" || !/^0x[0-9a-f]+$/i.test(value)) {
    throw new EvmWalletError("Wallet returned an invalid chain ID.", "INVALID_CHAIN_ID");
  }
  const chain = getEvmChain(value);
  if (!chain) throw new EvmWalletError("This EVM network is not currently supported.", "UNSUPPORTED_CHAIN");
  return chain;
}

async function assertChainUnchanged(provider, expectedChain) {
  const currentChain = normalizeChainId(await provider.request({ method: "eth_chainId" }));
  if (currentChain.chainId !== expectedChain.chainId) {
    throw new EvmWalletError("Wallet network changed during the request. Retry on the selected network.", "CHAIN_CHANGED");
  }
}

export function parseNativeAmount(amount, decimals = 18) {
  if (typeof amount !== "string" || amount.length > MAX_AMOUNT_LENGTH ||
      !Number.isInteger(decimals) || decimals < 0 || decimals > 36 ||
      !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(amount)) {
    throw new EvmWalletError("Enter a valid positive decimal amount.", "INVALID_AMOUNT");
  }
  const [whole, fraction = ""] = amount.split(".");
  if (fraction.length > decimals) {
    throw new EvmWalletError(`Amount supports at most ${decimals} decimal places.`, "INVALID_PRECISION");
  }
  const units = BigInt(whole) * (10n ** BigInt(decimals)) +
    BigInt((fraction + "0".repeat(decimals)).slice(0, decimals) || "0");
  if (units <= 0n) throw new EvmWalletError("Amount must be greater than zero.", "INVALID_AMOUNT");
  if (units > MAX_UINT256) throw new EvmWalletError("Amount exceeds the maximum value supported by this network.", "AMOUNT_OUT_OF_RANGE");
  return units;
}

export function formatNativeAmount(units, decimals = 18) {
  let value;
  try {
    value = typeof units === "bigint" ? units : BigInt(units);
  } catch (error) {
    throw new EvmWalletError("Wallet returned an invalid balance.", "INVALID_BALANCE", error);
  }
  if (value < 0n || !Number.isInteger(decimals) || decimals < 0 || decimals > 36) {
    throw new EvmWalletError("Wallet returned an invalid balance.", "INVALID_BALANCE");
  }
  const padded = value.toString().padStart(decimals + 1, "0");
  if (decimals === 0) return padded;
  const whole = padded.slice(0, -decimals);
  const fraction = padded.slice(-decimals).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

export async function connectEvmWallet(provider) {
  requireProvider(provider);
  let accounts;
  try {
    accounts = await provider.request({ method: "eth_requestAccounts" });
  } catch (error) {
    const message = ownDataValue(error, "message");
    const code = ownDataValue(error, "code");
    throw new EvmWalletError(
      typeof message === "string" && message.trim() ? message : "Wallet connection was rejected.",
      code === 4001 ? 4001 : "CONNECTION_FAILED",
      error
    );
  }
  if (!Array.isArray(accounts) || accounts.length === 0) {
    throw new EvmWalletError("The wallet did not return an authorized account.", "NO_ACCOUNTS");
  }
  const address = normalizeEvmAddress(accounts[0]);
  const chainId = await provider.request({ method: "eth_chainId" });
  const chain = normalizeChainId(chainId);
  return Object.freeze({ address, chain });
}

export async function readNativeBalance(provider, address) {
  requireProvider(provider);
  const normalizedAddress = normalizeEvmAddress(address);
  const chain = normalizeChainId(await provider.request({ method: "eth_chainId" }));
  const accounts = await provider.request({ method: "eth_accounts" });
  if (!walletHasAccount(accounts, normalizedAddress)) {
    throw new EvmWalletError("The balance account is not authorized by the connected wallet.", "ACCOUNT_NOT_AUTHORIZED");
  }
  const balanceHex = await provider.request({
    method: "eth_getBalance",
    params: [normalizedAddress, "latest"],
  });
  await assertChainUnchanged(provider, chain);
  const currentAccounts = await provider.request({ method: "eth_accounts" });
  if (!walletHasAccount(currentAccounts, normalizedAddress)) {
    throw new EvmWalletError("The balance account is no longer authorized by the connected wallet.", "ACCOUNT_NOT_AUTHORIZED");
  }
  if (typeof balanceHex !== "string" || !/^0x[0-9a-f]+$/i.test(balanceHex)) {
    throw new EvmWalletError("Wallet returned an invalid native balance.", "INVALID_BALANCE");
  }
  const balanceWei = BigInt(balanceHex);
  if (balanceWei > MAX_UINT256) {
    throw new EvmWalletError("Wallet returned a native balance outside the uint256 range.", "INVALID_BALANCE");
  }
  return Object.freeze({
    address: normalizedAddress,
    chain,
    balanceWei: balanceWei.toString(),
    balance: formatNativeAmount(balanceWei, chain.nativeCurrency.decimals),
  });
}

export async function sendNativeTransaction(provider, { from, to, amount }) {
  requireProvider(provider);
  const normalizedFrom = normalizeEvmAddress(from);
  const normalizedTo = normalizeEvmAddress(to);
  if (normalizedFrom.toLowerCase() === normalizedTo.toLowerCase()) {
    throw new EvmWalletError("Sender and recipient must be different.", "SELF_TRANSFER");
  }
  const chain = normalizeChainId(await provider.request({ method: "eth_chainId" }));
  const accounts = await provider.request({ method: "eth_accounts" });
  if (!Array.isArray(accounts) || !accounts.some((account) =>
    typeof account === "string" && account.toLowerCase() === normalizedFrom.toLowerCase())) {
    throw new EvmWalletError("The sender is not authorized by the connected wallet.", "ACCOUNT_NOT_AUTHORIZED");
  }
  await assertChainUnchanged(provider, chain);
  const value = parseNativeAmount(amount, chain.nativeCurrency.decimals);
  const currentAccounts = await provider.request({ method: "eth_accounts" });
  if (!walletHasAccount(currentAccounts, normalizedFrom)) {
    throw new EvmWalletError("The sender is no longer authorized by the connected wallet.", "ACCOUNT_NOT_AUTHORIZED");
  }
  const hash = await provider.request({
    method: "eth_sendTransaction",
    params: [{ from: normalizedFrom, to: normalizedTo, value: `0x${value.toString(16)}` }],
  });
  if (typeof hash !== "string" || !HASH_PATTERN.test(hash)) {
    throw new EvmWalletError("Wallet returned an invalid transaction hash.", "INVALID_TRANSACTION_HASH");
  }
  return Object.freeze({ hash, chain });
}

export async function getTransactionReceipt(provider, transactionHash, expectedChain) {
  requireProvider(provider);
  if (typeof transactionHash !== "string" || !HASH_PATTERN.test(transactionHash)) {
    throw new EvmWalletError("Enter a valid transaction hash.", "INVALID_TRANSACTION_HASH");
  }
  if (expectedChain) await assertChainUnchanged(provider, expectedChain);
  const receipt = await provider.request({
    method: "eth_getTransactionReceipt",
    params: [transactionHash],
  });
  if (expectedChain) await assertChainUnchanged(provider, expectedChain);
  if (receipt !== null && (!receipt || typeof receipt !== "object" || Array.isArray(receipt))) {
    throw new EvmWalletError("Wallet returned an invalid transaction receipt.", "INVALID_RECEIPT");
  }
  if (receipt !== null) {
    const hashDescriptor = Object.getOwnPropertyDescriptor(receipt, "transactionHash");
    const receiptHash = hashDescriptor && Object.prototype.hasOwnProperty.call(hashDescriptor, "value")
      ? hashDescriptor.value
      : undefined;
    if (typeof receiptHash !== "string" || !HASH_PATTERN.test(receiptHash) ||
        receiptHash.toLowerCase() !== transactionHash.toLowerCase()) {
      throw new EvmWalletError("Wallet returned a receipt for a different or unidentified transaction.", "INVALID_RECEIPT");
    }
  }
  return receipt;
}
