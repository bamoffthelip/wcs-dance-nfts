import "dotenv/config";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { mplCore } from "@metaplex-foundation/mpl-core";
import { keypairIdentity } from "@metaplex-foundation/umi";
import { createBundlrUploader } from "@metaplex-foundation/umi-uploader-bundlr";
import fs from "fs";
import path from "path";

const DEFAULT_RPC_URL = "https://api.mainnet-beta.solana.com";

/**
 * Loads your Solana keypair from the standard Solana CLI location:
 * ~/.config/solana/id.json
 */
export function loadWallet(): Uint8Array {
  const keypairPath = path.join(
    process.env.HOME || process.env.USERPROFILE || "",
    ".config",
    "solana",
    "id.json"
  );

  if (!fs.existsSync(keypairPath)) {
    throw new Error(`Solana wallet not found at ${keypairPath}`);
  }

  const secretKey = JSON.parse(fs.readFileSync(keypairPath, "utf8"));
  return new Uint8Array(secretKey);
}

/**
 * Creates and configures a UMI instance with:
 * - RPC endpoint
 * - Wallet identity
 * - Metaplex Core plugin
 * - Bundlr uploader for Arweave
 */
export function createUmiInstance() {
  const rpcUrl = process.env.SOLANA_RPC_URL || DEFAULT_RPC_URL;

  const umi = createUmi(rpcUrl).use(mplCore());

  // Load wallet
  const secretKey = loadWallet();
  const wallet = umi.eddsa.createKeypairFromSecretKey(secretKey);
  umi.use(keypairIdentity(wallet));

  // Add Bundlr uploader for Arweave uploads
  umi.uploader = createBundlrUploader(umi);

  return umi;
}
