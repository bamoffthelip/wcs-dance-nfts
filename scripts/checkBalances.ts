import { keypairIdentity } from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import {
  createBundlrUploader,
  isBundlrUploader,
} from "@metaplex-foundation/umi-uploader-bundlr";
import { Connection, PublicKey } from "@solana/web3.js";
import { loadWallet } from "./config";

type BalanceOptions = {
  rpcUrl: string;
};

const DEFAULT_RPC_URL = "https://api.mainnet-beta.solana.com";

function parseCliArgs(argv: string[]): BalanceOptions {
  let rpcUrl = DEFAULT_RPC_URL;

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];

    if (token === "--rpc") {
      const value = argv[i + 1];
      if (!value || value.startsWith("--")) {
        throw new Error("Missing value for --rpc");
      }
      rpcUrl = value;
      i += 1;
      continue;
    }

    if (token === "--help" || token === "-h") {
      printUsage();
      process.exit(0);
    }

    throw new Error(`Unknown argument: ${token}`);
  }

  return { rpcUrl };
}

function printUsage(): void {
  console.log("Check wallet and Bundlr balances (no minting)");
  console.log("");
  console.log("Usage:");
  console.log("  npx ts-node scripts/checkBalances.ts");
  console.log("  npx ts-node scripts/checkBalances.ts --rpc https://api.devnet.solana.com");
}

function lamportsToSol(lamports: bigint): string {
  return (Number(lamports) / 1_000_000_000).toFixed(9);
}

function formatAmount(amount: { basisPoints: bigint; decimals: number }): string {
  return (Number(amount.basisPoints) / Math.pow(10, amount.decimals)).toFixed(
    amount.decimals
  );
}

async function main(): Promise<void> {
  const options = parseCliArgs(process.argv.slice(2));

  const umi = createUmi(options.rpcUrl);
  const wallet = umi.eddsa.createKeypairFromSecretKey(loadWallet());
  umi.use(keypairIdentity(wallet));
  umi.uploader = createBundlrUploader(umi);

  const publicKeyString = wallet.publicKey.toString();
  const web3PublicKey = new PublicKey(publicKeyString);
  const connection = new Connection(options.rpcUrl, "confirmed");

  const walletLamports = BigInt(await connection.getBalance(web3PublicKey));

  console.log(`RPC: ${options.rpcUrl}`);
  console.log(`Wallet: ${publicKeyString}`);
  console.log(`Wallet SOL: ${lamportsToSol(walletLamports)} SOL`);

  if (isBundlrUploader(umi.uploader)) {
    const bundlrBalance = await umi.uploader.getBalance();
    console.log(`Bundlr: ${formatAmount(bundlrBalance)} SOL`);
  } else {
    console.log("Bundlr: unavailable (non-Bundlr uploader)");
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exit(1);
  });
}
