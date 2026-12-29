/* global BigInt */
const MAINNET_BECH32 = /^bc1[ac-hj-np-z02-9]{11,71}$/i;
const TESTNET_BECH32 = /^tb1[ac-hj-np-z02-9]{11,71}$/i;
const REGTEST_BECH32 = /^bcrt1[ac-hj-np-z02-9]{11,71}$/i;
const MAINNET_BASE58 = /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/;
const TESTNET_BASE58 = /^[mn2][a-km-zA-HJ-NP-Z1-9]{25,34}$/;
const TXID_PATTERN = /^[0-9a-f]{64}$/i;
const MAX_BTC_SATOSHIS = 21000000n * 100000000n;
const BECH32_ALPHABET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";

function ownDataValue(record, field) {
  if (!record || typeof record !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(record, field);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

export class BitcoinWalletError extends Error {
  constructor(message, code = "BITCOIN_WALLET_ERROR", cause) {
    super(message);
    this.name = "BitcoinWalletError";
    this.code = code;
    if (cause !== undefined) this.cause = cause;
  }
}

function bech32Polymod(values) {
  const generators = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let checksum = 1;
  for (const value of values) {
    const top = checksum >>> 25;
    checksum = ((checksum & 0x1ffffff) << 5) ^ value;
    for (let index = 0; index < generators.length; index += 1) {
      if ((top >>> index) & 1) checksum ^= generators[index];
    }
  }
  return checksum >>> 0;
}

function convertWitnessProgram(data) {
  let accumulator = 0;
  let bits = 0;
  const output = [];
  for (const value of data) {
    accumulator = (accumulator << 5) | value;
    bits += 5;
    while (bits >= 8) {
      bits -= 8;
      output.push((accumulator >>> bits) & 255);
    }
  }
  if (bits >= 5 || ((accumulator << (8 - bits)) & 255) !== 0) return null;
  return output;
}

function validateWitnessAddress(address, expectedHrp) {
  if (address !== address.toLowerCase() && address !== address.toUpperCase()) return false;
  const normalized = address.toLowerCase();
  const separator = normalized.lastIndexOf("1");
  if (separator < 1 || normalized.slice(0, separator) !== expectedHrp) return false;
  const dataText = normalized.slice(separator + 1);
  const data = [];
  for (const character of dataText) {
    const value = BECH32_ALPHABET.indexOf(character);
    if (value < 0) return false;
    data.push(value);
  }
  if (data.length < 7) return false;
  const expandedHrp = [
    ...Array.from(expectedHrp, (character) => character.charCodeAt(0) >>> 5),
    0,
    ...Array.from(expectedHrp, (character) => character.charCodeAt(0) & 31),
  ];
  const checksum = bech32Polymod([...expandedHrp, ...data]);
  const version = data[0];
  if (version > 16) return false;
  if (version === 0 && checksum !== 1) return false;
  if (version > 0 && checksum !== 0x2bc830a3) return false;
  const program = convertWitnessProgram(data.slice(1, -6));
  if (!program || program.length < 2 || program.length > 40) return false;
  return version !== 0 || program.length === 20 || program.length === 32;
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
    ? (MAINNET_BECH32.test(address) && validateWitnessAddress(address, "bc")) || MAINNET_BASE58.test(address)
    : normalizedNetwork === "regtest"
      ? (REGTEST_BECH32.test(address) && validateWitnessAddress(address, "bcrt")) || TESTNET_BASE58.test(address)
      : (TESTNET_BECH32.test(address) && validateWitnessAddress(address, "tb")) || TESTNET_BASE58.test(address);
  if (!valid) throw new BitcoinWalletError("Wallet returned a malformed Bitcoin address or an address for a different network.", "NETWORK_MISMATCH");
  return /^(?:bc1|tb1|bcrt1)/i.test(address) ? address.toLowerCase() : address;
}

function walletHasAddress(accounts, expectedAddress, network) {
  if (!Array.isArray(accounts)) return false;
  return accounts.some((account) => {
    try {
      return normalizeBitcoinAddress(account, network) === expectedAddress;
    } catch (error) {
      return false;
    }
  });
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

function parseSatoshiValue(value) {
  let satoshis;
  try {
    if (typeof value === "bigint") {
      satoshis = value;
    } else if (typeof value === "number" && Number.isSafeInteger(value)) {
      satoshis = BigInt(value);
    } else if (typeof value === "string" && /^\d{1,32}$/.test(value)) {
      satoshis = BigInt(value);
    } else {
      throw new TypeError("Invalid satoshi value.");
    }
  } catch (error) {
    throw new BitcoinWalletError("Wallet returned an invalid satoshi balance.", "INVALID_BALANCE", error);
  }
  if (satoshis < 0n || satoshis > MAX_BTC_SATOSHIS) {
    throw new BitcoinWalletError("Wallet returned an invalid satoshi balance.", "INVALID_BALANCE");
  }
  return satoshis;
}

export function formatSatoshis(value) {
  const satoshis = parseSatoshiValue(value);
  const padded = satoshis.toString().padStart(9, "0");
  const whole = padded.slice(0, -8);
  const fraction = padded.slice(-8).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

function toSafeSatoshis(value) {
  const satoshis = parseSatoshiValue(value);
  if (satoshis > BigInt(Number.MAX_SAFE_INTEGER)) {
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
    const message = ownDataValue(error, "message");
    const code = ownDataValue(error, "code");
    throw new BitcoinWalletError(
      typeof message === "string" && message.trim() ? message : "Bitcoin wallet connection was rejected.",
      code === 4001 ? 4001 : "CONNECTION_FAILED",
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
  const address = normalizeBitcoinAddress(expectedAddress, network);
  const accounts = typeof provider.getAccounts === "function" ? await provider.getAccounts() : await provider.requestAccounts();
  if (!walletHasAddress(accounts, address, network)) {
    throw new BitcoinWalletError("The address is not authorized by the connected wallet.", "ACCOUNT_NOT_AUTHORIZED");
  }
  const balance = await provider.getBalance();
  if (!balance || typeof balance !== "object" || Array.isArray(balance)) {
    throw new BitcoinWalletError("Wallet returned an invalid Bitcoin balance.", "INVALID_BALANCE");
  }
  const confirmed = toSafeSatoshis(ownDataValue(balance, "confirmed"));
  const unconfirmed = toSafeSatoshis(ownDataValue(balance, "unconfirmed"));
  const totalDescriptor = Object.getOwnPropertyDescriptor(balance, "total");
  if (totalDescriptor && !Object.prototype.hasOwnProperty.call(totalDescriptor, "value")) {
    throw new BitcoinWalletError("Wallet returned an invalid Bitcoin balance.", "INVALID_BALANCE");
  }
  const totalValue = totalDescriptor ? totalDescriptor.value : undefined;
  const total = totalValue === undefined ? confirmed + unconfirmed : toSafeSatoshis(totalValue);
  const currentNetwork = normalizeBitcoinNetwork(await provider.getNetwork());
  if (currentNetwork !== network) {
    throw new BitcoinWalletError("Wallet network changed during the request. Retry on the selected network.", "NETWORK_CHANGED");
  }
  const currentAccounts = typeof provider.getAccounts === "function" ? await provider.getAccounts() : await provider.requestAccounts();
  if (!walletHasAddress(currentAccounts, address, network)) {
    throw new BitcoinWalletError("The address is no longer authorized by the connected wallet.", "ACCOUNT_NOT_AUTHORIZED");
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
  if (!walletHasAddress(accounts, sender, network)) {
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
  const currentAccounts = typeof provider.getAccounts === "function" ? await provider.getAccounts() : await provider.requestAccounts();
  if (!walletHasAddress(currentAccounts, sender, network)) {
    throw new BitcoinWalletError("The sender is no longer authorized by the connected wallet.", "ACCOUNT_NOT_AUTHORIZED");
  }
  const txid = await provider.sendBitcoin(recipient, Number(satoshis));
  if (typeof txid !== "string" || !TXID_PATTERN.test(txid)) {
    throw new BitcoinWalletError("Wallet returned an invalid Bitcoin transaction ID.", "INVALID_TXID");
  }
  return Object.freeze({ txid, network, satoshis: satoshis.toString() });
}
