import "dotenv/config";
import fs from "fs";
import path from "path";
import { Connection, PublicKey, ParsedTransactionWithMeta, ConfirmedSignatureInfo } from "@solana/web3.js";

type CliOptions = {
  rpcUrl: string;
  reportPath: string;
  outDir: string;
  fromUnix?: number;
  toUnix?: number;
  maxSignaturesPerWallet: number;
  walletFilters: string[];
};

type RoyaltyEntry = {
  role: string;
  name?: string;
  address: string;
};

type MintReport = {
  signerWallet?: string;
  royalties?: RoyaltyEntry[];
};

type WalletTarget = {
  address: string;
  labels: string[];
};

type LedgerRow = {
  timestamp: string;
  slot: number;
  signature: string;
  wallet: string;
  labels: string;
  deltaLamports: number;
  deltaSol: string;
  feeLamports: number;
  feeSol: string;
  classification: string;
  monitoredCounterparties: string;
};

type WalletSummary = {
  wallet: string;
  labels: string;
  txCount: number;
  inflowLamports: number;
  outflowLamports: number;
  netLamports: number;
  feesLamports: number;
  firstSeen: string;
  lastSeen: string;
};

const DEFAULT_RPC_URL = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const DEFAULT_MAX_SIGNATURES = 2000;

function printUsage(): void {
  console.log("Export wallet accounting report for mint wallets");
  console.log("");
  console.log("Usage:");
  console.log("  npx ts-node scripts/exportWalletAccounting.ts [options]");
  console.log("");
  console.log("Options:");
  console.log("  --rpc <url>                 Solana RPC endpoint (default mainnet)");
  console.log("  --report <path>             Mint report JSON path (default latest metadata/mint-report-*.json)");
  console.log("  --out-dir <path>            Output directory (default metadata/accounting)");
  console.log("  --from <date-or-iso>        Include tx on/after this UTC time (e.g. 2026-03-20)");
  console.log("  --to <date-or-iso>          Include tx on/before this UTC time (e.g. 2026-04-04)");
  console.log("  --max-signatures <number>   Max signatures per wallet (default 2000)");
  console.log("  --wallet <pubkey>           Limit export to one wallet (repeatable)");
  console.log("  --help                      Show this help");
}

function parseDateArg(raw: string, endOfDay: boolean): number {
  const hasTime = raw.includes("T");
  const iso = hasTime ? raw : `${raw}${endOfDay ? "T23:59:59.999Z" : "T00:00:00.000Z"}`;
  const parsed = Date.parse(iso);

  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid date value: ${raw}`);
  }

  return Math.floor(parsed / 1000);
}

function findLatestMintReportPath(): string {
  const metadataDir = path.resolve(__dirname, "..", "metadata");

  if (!fs.existsSync(metadataDir)) {
    throw new Error(`Metadata directory not found: ${metadataDir}`);
  }

  const reports = fs
    .readdirSync(metadataDir)
    .filter((name) => name.startsWith("mint-report-") && name.endsWith(".json"))
    .sort((a, b) => a.localeCompare(b));

  if (reports.length === 0) {
    throw new Error("No mint report files found in metadata/ (expected mint-report-*.json)");
  }

  return path.join(metadataDir, reports[reports.length - 1]);
}

function parseCliArgs(argv: string[]): CliOptions {
  let rpcUrl = DEFAULT_RPC_URL;
  let reportPath = findLatestMintReportPath();
  let outDir = path.resolve(__dirname, "..", "metadata", "accounting");
  let fromUnix: number | undefined;
  let toUnix: number | undefined;
  let maxSignaturesPerWallet = DEFAULT_MAX_SIGNATURES;
  const walletFilters: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    const value = argv[i + 1];

    if (token === "--help" || token === "-h") {
      printUsage();
      process.exit(0);
    }

    if (token === "--rpc") {
      if (!value || value.startsWith("--")) throw new Error("Missing value for --rpc");
      rpcUrl = value;
      i += 1;
      continue;
    }

    if (token === "--report") {
      if (!value || value.startsWith("--")) throw new Error("Missing value for --report");
      reportPath = path.resolve(process.cwd(), value);
      i += 1;
      continue;
    }

    if (token === "--out-dir") {
      if (!value || value.startsWith("--")) throw new Error("Missing value for --out-dir");
      outDir = path.resolve(process.cwd(), value);
      i += 1;
      continue;
    }

    if (token === "--from") {
      if (!value || value.startsWith("--")) throw new Error("Missing value for --from");
      fromUnix = parseDateArg(value, false);
      i += 1;
      continue;
    }

    if (token === "--to") {
      if (!value || value.startsWith("--")) throw new Error("Missing value for --to");
      toUnix = parseDateArg(value, true);
      i += 1;
      continue;
    }

    if (token === "--max-signatures") {
      if (!value || value.startsWith("--")) throw new Error("Missing value for --max-signatures");
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error("--max-signatures must be a positive number");
      }
      maxSignaturesPerWallet = Math.floor(parsed);
      i += 1;
      continue;
    }

    if (token === "--wallet") {
      if (!value || value.startsWith("--")) throw new Error("Missing value for --wallet");
      new PublicKey(value);
      walletFilters.push(value);
      i += 1;
      continue;
    }

    throw new Error(`Unknown argument: ${token}`);
  }

  if (fromUnix !== undefined && toUnix !== undefined && fromUnix > toUnix) {
    throw new Error("--from must be earlier than --to");
  }

  return {
    rpcUrl,
    reportPath,
    outDir,
    fromUnix,
    toUnix,
    maxSignaturesPerWallet,
    walletFilters,
  };
}

function loadReport(reportPath: string): MintReport {
  if (!fs.existsSync(reportPath)) {
    throw new Error(`Report file not found: ${reportPath}`);
  }

  const parsed = JSON.parse(fs.readFileSync(reportPath, "utf8")) as MintReport;
  return parsed;
}

function buildWalletTargets(report: MintReport): WalletTarget[] {
  const labelsByAddress = new Map<string, Set<string>>();

  const add = (address: string | undefined, label: string) => {
    if (!address) return;

    // Validate early to avoid spending time on malformed addresses.
    new PublicKey(address);

    const labels = labelsByAddress.get(address) || new Set<string>();
    labels.add(label);
    labelsByAddress.set(address, labels);
  };

  add(report.signerWallet, "signer");

  for (const royalty of report.royalties || []) {
    const suffix = royalty.name ? `:${royalty.name}` : "";
    add(royalty.address, `${royalty.role}${suffix}`);
  }

  if (labelsByAddress.size === 0) {
    throw new Error("No wallet addresses found in the report");
  }

  return Array.from(labelsByAddress.entries()).map(([address, labels]) => ({
    address,
    labels: Array.from(labels.values()).sort(),
  }));
}

function escapeCsv(value: string | number): string {
  const text = String(value);
  if (text.includes(",") || text.includes("\n") || text.includes("\"")) {
    return `"${text.replace(/\"/g, '""')}"`;
  }
  return text;
}

function lamportsToSolString(lamports: number): string {
  return (lamports / 1_000_000_000).toFixed(9);
}

function getAccountKeyStrings(tx: ParsedTransactionWithMeta): string[] {
  return tx.transaction.message.accountKeys.map((accountKey) => {
    if (typeof accountKey === "string") return accountKey;

    const key = (accountKey as { pubkey?: PublicKey | string }).pubkey;
    if (typeof key === "string") return key;
    if (key) return key.toBase58();

    return "";
  });
}

async function collectSignaturesForWallet(
  connection: Connection,
  wallet: string,
  fromUnix: number | undefined,
  toUnix: number | undefined,
  maxSignatures: number
): Promise<ConfirmedSignatureInfo[]> {
  const results: ConfirmedSignatureInfo[] = [];
  const publicKey = new PublicKey(wallet);
  let before: string | undefined;
  let done = false;

  while (!done && results.length < maxSignatures) {
    const remaining = maxSignatures - results.length;
    const limit = Math.min(1000, remaining);

    const page = await withRpcRetry(() =>
      connection.getSignaturesForAddress(publicKey, {
        before,
        limit,
      })
    );

    if (page.length === 0) {
      break;
    }

    for (const info of page) {
      const blockTime = info.blockTime;

      if (toUnix !== undefined && blockTime != null && blockTime > toUnix) {
        continue;
      }

      if (fromUnix !== undefined && blockTime != null && blockTime < fromUnix) {
        done = true;
        break;
      }

      results.push(info);
      if (results.length >= maxSignatures) {
        done = true;
        break;
      }
    }

    before = page[page.length - 1]?.signature;
  }

  return results;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRateLimitError(error: unknown): boolean {
  const text = error instanceof Error ? error.message : String(error);
  return text.includes("429") || text.toLowerCase().includes("too many requests");
}

async function withRpcRetry<T>(fn: () => Promise<T>): Promise<T> {
  let waitMs = 750;
  const maxAttempts = 6;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (!isRateLimitError(error) || attempt === maxAttempts) {
        throw error;
      }

      await sleep(waitMs);
      waitMs *= 2;
    }
  }

  throw new Error("RPC retry failed unexpectedly");
}

function classifyDelta(
  deltaLamports: number,
  feeLamports: number,
  otherMonitoredDeltas: number[]
): string {
  const hasMonitoredCounterparty = otherMonitoredDeltas.some((n) => n !== 0);

  if (deltaLamports === 0 && feeLamports > 0) return "fee_only";
  if (deltaLamports < 0 && hasMonitoredCounterparty) return "internal_out";
  if (deltaLamports > 0 && hasMonitoredCounterparty) return "internal_in";
  if (deltaLamports > 0) return "inflow";
  if (deltaLamports < 0) return "outflow";

  return "no_sol_change";
}

function toIso(blockTime: number | null | undefined): string {
  if (!blockTime) return "";
  return new Date(blockTime * 1000).toISOString();
}

function writeCsv(filePath: string, header: string[], rows: Array<Array<string | number>>): void {
  const lines = [header.map(escapeCsv).join(",")];

  for (const row of rows) {
    lines.push(row.map(escapeCsv).join(","));
  }

  fs.writeFileSync(filePath, `${lines.join("\n")}\n`, "utf8");
}

async function main(): Promise<void> {
  const options = parseCliArgs(process.argv.slice(2));
  const report = loadReport(options.reportPath);
  const allWallets = buildWalletTargets(report);
  const wallets =
    options.walletFilters.length === 0
      ? allWallets
      : allWallets.filter((wallet) => options.walletFilters.includes(wallet.address));

  if (wallets.length === 0) {
    throw new Error("No wallets matched --wallet filters");
  }

  const connection = new Connection(options.rpcUrl, "confirmed");

  console.log(`RPC: ${options.rpcUrl}`);
  console.log(`Report: ${options.reportPath}`);
  console.log(`Wallets: ${wallets.length}`);

  const signatureToWalletMatches = new Map<string, Set<string>>();

  for (const wallet of wallets) {
    console.log(`Scanning signatures for ${wallet.address} (${wallet.labels.join("|")})`);

    const signatures = await collectSignaturesForWallet(
      connection,
      wallet.address,
      options.fromUnix,
      options.toUnix,
      options.maxSignaturesPerWallet
    );

    console.log(`  Found ${signatures.length} signatures within filters`);

    for (const sigInfo of signatures) {
      const matchedWallets = signatureToWalletMatches.get(sigInfo.signature) || new Set<string>();
      matchedWallets.add(wallet.address);
      signatureToWalletMatches.set(sigInfo.signature, matchedWallets);
    }
  }

  const signatures = Array.from(signatureToWalletMatches.keys());
  if (signatures.length === 0) {
    throw new Error("No signatures found for the selected wallets/date range");
  }

  console.log(`Unique signatures to fetch: ${signatures.length}`);

  const txBySignature = new Map<string, ParsedTransactionWithMeta>();

  for (let i = 0; i < signatures.length; i++) {
    const signature = signatures[i];
    const tx = await withRpcRetry(() =>
      connection.getParsedTransaction(signature, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      })
    );

    if (tx) {
      txBySignature.set(signature, tx);
    }

    if ((i + 1) % 25 === 0 || i + 1 === signatures.length) {
      console.log(`Fetched ${i + 1} / ${signatures.length}`);
    }

    await sleep(200);
  }

  const walletLabelMap = new Map<string, string>(
    wallets.map((w) => [w.address, w.labels.join("|")])
  );
  const monitoredAddresses = wallets.map((w) => w.address);

  const ledgerRows: LedgerRow[] = [];

  for (const signature of signatures) {
    const tx = txBySignature.get(signature);
    if (!tx || !tx.meta) continue;

    const keys = getAccountKeyStrings(tx);
    const pre = tx.meta.preBalances;
    const post = tx.meta.postBalances;

    for (const walletAddress of monitoredAddresses) {
      const index = keys.indexOf(walletAddress);
      if (index < 0) continue;

      const deltaLamports = post[index] - pre[index];
      const feeLamports = index === 0 ? tx.meta.fee : 0;

      const counterparties: string[] = [];
      const otherMonitoredDeltas: number[] = [];

      for (const otherWallet of monitoredAddresses) {
        if (otherWallet === walletAddress) continue;

        const otherIndex = keys.indexOf(otherWallet);
        if (otherIndex < 0) continue;

        const otherDelta = post[otherIndex] - pre[otherIndex];
        if (otherDelta !== 0) {
          otherMonitoredDeltas.push(otherDelta);
          counterparties.push(`${otherWallet}:${lamportsToSolString(otherDelta)}`);
        }
      }

      const classification = classifyDelta(deltaLamports, feeLamports, otherMonitoredDeltas);

      ledgerRows.push({
        timestamp: toIso(tx.blockTime),
        slot: tx.slot,
        signature,
        wallet: walletAddress,
        labels: walletLabelMap.get(walletAddress) || "",
        deltaLamports,
        deltaSol: lamportsToSolString(deltaLamports),
        feeLamports,
        feeSol: lamportsToSolString(feeLamports),
        classification,
        monitoredCounterparties: counterparties.join(";"),
      });
    }
  }

  ledgerRows.sort((a, b) => {
    if (a.timestamp === b.timestamp) {
      if (a.wallet === b.wallet) return a.signature.localeCompare(b.signature);
      return a.wallet.localeCompare(b.wallet);
    }
    return a.timestamp.localeCompare(b.timestamp);
  });

  const summaryMap = new Map<string, WalletSummary>();

  for (const wallet of wallets) {
    summaryMap.set(wallet.address, {
      wallet: wallet.address,
      labels: wallet.labels.join("|"),
      txCount: 0,
      inflowLamports: 0,
      outflowLamports: 0,
      netLamports: 0,
      feesLamports: 0,
      firstSeen: "",
      lastSeen: "",
    });
  }

  for (const row of ledgerRows) {
    const summary = summaryMap.get(row.wallet);
    if (!summary) continue;

    summary.txCount += 1;
    summary.netLamports += row.deltaLamports;
    summary.feesLamports += row.feeLamports;

    if (row.deltaLamports > 0) summary.inflowLamports += row.deltaLamports;
    if (row.deltaLamports < 0) summary.outflowLamports += Math.abs(row.deltaLamports);

    if (row.timestamp) {
      if (!summary.firstSeen || row.timestamp < summary.firstSeen) summary.firstSeen = row.timestamp;
      if (!summary.lastSeen || row.timestamp > summary.lastSeen) summary.lastSeen = row.timestamp;
    }
  }

  fs.mkdirSync(options.outDir, { recursive: true });

  const stamp = new Date().toISOString().slice(0, 10);
  const ledgerFile = path.join(options.outDir, `wallet-ledger-${stamp}.csv`);
  const summaryFile = path.join(options.outDir, `wallet-summary-${stamp}.csv`);

  writeCsv(
    ledgerFile,
    [
      "timestamp_utc",
      "slot",
      "signature",
      "wallet",
      "labels",
      "delta_lamports",
      "delta_sol",
      "fee_lamports",
      "fee_sol",
      "classification",
      "monitored_counterparties",
    ],
    ledgerRows.map((r) => [
      r.timestamp,
      r.slot,
      r.signature,
      r.wallet,
      r.labels,
      r.deltaLamports,
      r.deltaSol,
      r.feeLamports,
      r.feeSol,
      r.classification,
      r.monitoredCounterparties,
    ])
  );

  const summaries = Array.from(summaryMap.values()).sort((a, b) => a.wallet.localeCompare(b.wallet));

  writeCsv(
    summaryFile,
    [
      "wallet",
      "labels",
      "tx_count",
      "inflow_lamports",
      "inflow_sol",
      "outflow_lamports",
      "outflow_sol",
      "net_lamports",
      "net_sol",
      "fees_lamports",
      "fees_sol",
      "first_seen_utc",
      "last_seen_utc",
    ],
    summaries.map((s) => [
      s.wallet,
      s.labels,
      s.txCount,
      s.inflowLamports,
      lamportsToSolString(s.inflowLamports),
      s.outflowLamports,
      lamportsToSolString(s.outflowLamports),
      s.netLamports,
      lamportsToSolString(s.netLamports),
      s.feesLamports,
      lamportsToSolString(s.feesLamports),
      s.firstSeen,
      s.lastSeen,
    ])
  );

  console.log("");
  console.log(`Ledger CSV: ${ledgerFile}`);
  console.log(`Summary CSV: ${summaryFile}`);
  console.log(`Rows exported: ${ledgerRows.length}`);
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exit(1);
  });
}
