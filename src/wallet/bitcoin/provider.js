const MAINNET_BECH32 = /^bc1[ac-hj-np-z02-9]{11,71}$/i;
const TESTNET_BECH32 = /^tb1[ac-hj-np-z02-9]{11,71}$/i;
const REGTEST_BECH32 = /^bcrt1[ac-hj-np-z02-9]{11,71}$/i;
const MAINNET_BASE58 = /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/;
const TESTNET_BASE58 = /^[mn2][a-km-zA-HJ-NP-Z1-9]{25,34}$/;
const TXID_PATTERN = /^[0-9a-f]{64}$/i;
const MAX_BTC_SATOSHIS = 21000000n * 100000000n;

export class BitcoinWalletError extends Error {
  constructor(message, code = "BITCOIN_WALLET_ERROR", cause) {
    super(message);
    this.name = "BitcoinWalletError";
    this.code = code;
    if (cause !== undefined) this.cause = cause;
  }
}

function requireProvider(provider) {
  if (!provider || typeof provider.requestAccounts !== "function" ||
      typeof provider.getNetwork !== "function" || typeof provider.getBalance !== "function") {
    throw new BitcoinWalletError("A supported Bitcoin wallet provider is required.", "PROVIDER_UNAVAILABLE");
  }
}

export function normalizeBitcoinNetwork(value) {
  const network = typeof value === "string" ? value.toLowerCase() : "";
  if (network === "livenet" || network === "mainnet" || network === "bitcoin") return "mainnet";
  if (network === "testnet" || network === "testnet4") return "testnet";
  if (network === "signet") return "signet";
  if (network === "regtest") return "regtest";
  throw new BitcoinWalletError("Wallet returned an unsupported Bitcoin network.", "UNSUPPORTED_NETWORK");
}

export function normalizeBitcoinAddress(address, network) {
  const normalizedNetwork = normalizeBitcoinNetwork(network);
  if (typeof address !== "string" || address.length > 90 || address.trim() !== address) {
    throw new BitcoinWalletError("Wallet returned an invalid Bitcoin address.", "INVALID_ADDRESS");
  }
  const valid = normalizedNetwork === "mainnet"
    ? MAINNET_BECH32.test(address) || MAINNET_BASE58.test(address)
    : normalizedNetwork === "regtest"
      ? REGTEST_BECH32.test(address)
      : TESTNET_BECH32.test(address) || TESTNET_BASE58.test(address);
  if (!valid) throw new BitcoinWalletError("Bitcoin address does not match the connected network.", "NETWORK_MISMATCH");
  return address;
}

export function parseBtcAmount(amount) {
  if (typeof amount !== "string" || amount.length > 32 ||
      !/^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/.test(amount)) {
    throw new BitcoinWalletError("Enter a valid BTC amount with up to 8 decimal places.", "INVALID_AMOUNT");
  }
  const [whole, fraction = ""] = amount.split(".");
  const satoshis = BigInt(whole) * 100000000n + BigInt((fraction + "0".repeat(8)).slice(0, 8) || "0");
  if (satoshis <= 0n) throw new BitcoinWalletError("Amount must be greater than zero.", "INVALID_AMOUNT");
  if (satoshis > MAX_BTC_SATOSHIS) throw new BitcoinWalletError("Amount exceeds the Bitcoin supply limit.", "INVALID_AMOUNT");
  return satoshis;
}

export function formatSatoshis(value) {
  let satoshis;
  try {
    satoshis = typeof value === "bigint" ? value : BigInt(value);
  } catch (error) {
    throw new BitcoinWalletError("Wallet returned an invalid satoshi balance.", "INVALID_BALANCE", error);
  }
  if (satoshis < 0n || satoshis > MAX_BTC_SATOSHIS) {
    throw new BitcoinWalletError("Wallet returned an invalid satoshi balance.", "INVALID_BALANCE");
  }
  const padded = satoshis.toString().padStart(9, "0");
  const whole = padded.slice(0, -8);
  const fraction = padded.slice(-8).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

function toSafeSatoshis(value) {
  let satoshis;
  try {
    satoshis = typeof value === "bigint" ? value : BigInt(value);
  } catch (error) {
    throw new BitcoinWalletError("Wallet returned an invalid satoshi balance.", "INVALID_BALANCE", error);
  }
  if (satoshis < 0n || satoshis > MAX_BTC_SATOSHIS || satoshis > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new BitcoinWalletError("Wallet returned an invalid satoshi balance.", "INVALID_BALANCE");
  }
  return satoshis;
}

export async function connectBitcoinWallet(provider) {
  requireProvider(provider);
  let accounts;
  try {
    accounts = await provider.requestAccounts();
  } catch (error) {
    throw new BitcoinWalletError(
      error && error.message ? error.message : "Bitcoin wallet connection was rejected.",
      error && error.code === 4001 ? 4001 : "CONNECTION_FAILED",
      error
    );
  }
  if (!Array.isArray(accounts) || accounts.length === 0 || typeof accounts[0] !== "string") {
    throw new BitcoinWalletError("Wallet did not return an authorized Bitcoin account.", "NO_ACCOUNTS");
  }
  const network = normalizeBitcoinNetwork(await provider.getNetwork());
  const address = normalizeBitcoinAddress(accounts[0], network);
  return Object.freeze({ address, network });
}

export async function readBitcoinBalance(provider, expectedAddress) {
  requireProvider(provider);
  const network = normalizeBitcoinNetwork(await provider.getNetwork());
  const accounts = typeof provider.getAccounts === "function" ? await provider.getAccounts() : await provider.requestAccounts();
  if (!Array.isArray(accounts) || !accounts.includes(expectedAddress)) {
    throw new BitcoinWalletError("The address is not authorized by the connected wallet.", "ACCOUNT_NOT_AUTHORIZED");
  }
  const address = normalizeBitcoinAddress(expectedAddress, network);
  const balance = await provider.getBalance();
  const confirmed = toSafeSatoshis(balance && balance.confirmed);
  const unconfirmed = toSafeSatoshis(balance && balance.unconfirmed);
  const total = balance && balance.total !== undefined
    ? toSafeSatoshis(balance.total)
    : confirmed + unconfirmed;
  const currentNetwork = normalizeBitcoinNetwork(await provider.getNetwork());
  if (currentNetwork !== network) {
    throw new BitcoinWalletError("Wallet network changed during the request. Retry on the selected network.", "NETWORK_CHANGED");
  }
  if (total !== confirmed + unconfirmed) {
    throw new BitcoinWalletError("Wallet returned an inconsistent Bitcoin balance.", "INVALID_BALANCE");
  }
  return Object.freeze({
    address,
    network,
    confirmedSatoshis: confirmed.toString(),
    unconfirmedSatoshis: unconfirmed.toString(),
    totalSatoshis: total.toString(),
    btc: formatSatoshis(total),
  });
}

export async function sendBitcoinTransaction(provider, { from, to, amount }) {
  requireProvider(provider);
  if (typeof provider.sendBitcoin !== "function") {
    throw new BitcoinWalletError("Connected wallet cannot submit Bitcoin transactions.", "SIGNING_UNAVAILABLE");
  }
  const network = normalizeBitcoinNetwork(await provider.getNetwork());
  const sender = normalizeBitcoinAddress(from, network);
  const recipient = normalizeBitcoinAddress(to, network);
  if (sender === recipient) throw new BitcoinWalletError("Sender and recipient must be different.", "SELF_TRANSFER");
  const accounts = typeof provider.getAccounts === "function" ? await provider.getAccounts() : await provider.requestAccounts();
  if (!Array.isArray(accounts) || !accounts.includes(sender)) {
    throw new BitcoinWalletError("The sender is not authorized by the connected wallet.", "ACCOUNT_NOT_AUTHORIZED");
  }
  const satoshis = parseBtcAmount(amount);
  if (satoshis > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new BitcoinWalletError("Amount exceeds the wallet provider's safe satoshi range.", "INVALID_AMOUNT");
  }
  const currentNetwork = normalizeBitcoinNetwork(await provider.getNetwork());
  if (currentNetwork !== network) {
    throw new BitcoinWalletError("Wallet network changed before signing. Retry on the selected network.", "NETWORK_CHANGED");
  }
  const txid = await provider.sendBitcoin(recipient, Number(satoshis));
  if (typeof txid !== "string" || !TXID_PATTERN.test(txid)) {
    throw new BitcoinWalletError("Wallet returned an invalid Bitcoin transaction ID.", "INVALID_TXID");
  }
  return Object.freeze({ txid, network, satoshis: satoshis.toString() });
}
