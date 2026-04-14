import {
  keypairIdentity,
  generateSigner,
  createGenericFile,
} from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { mplCore } from "@metaplex-foundation/mpl-core";
import { createCollection } from "@metaplex-foundation/mpl-core";
import {
  createBundlrUploader,
  isBundlrUploader,
} from "@metaplex-foundation/umi-uploader-bundlr";
import fs from "fs";
import path from "path";
import { Connection, PublicKey } from "@solana/web3.js";
import { loadWallet } from "./config";

const MAINNET_RPC_URL = "https://api.mainnet-beta.solana.com";

type CreateGenesisCollectionOptions = {
  imagePath?: string;
};

function detectImageContentType(filePath: string): string {
  const extension = path.extname(filePath).toLowerCase();

  switch (extension) {
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    default:
      throw new Error(
        `Unsupported image extension \"${extension}\". Use .jpg, .jpeg, .png, or .webp.`
      );
  }
}

function resolveImagePath(imagePath?: string): string {
  if (!imagePath) {
    return path.resolve(process.cwd(), "assets", "collection-image.jpg");
  }

  return path.isAbsolute(imagePath)
    ? imagePath
    : path.resolve(process.cwd(), imagePath);
}

function assertImageFile(filePath: string): void {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Collection image not found: ${filePath}`);
  }

  const stat = fs.statSync(filePath);
  if (!stat.isFile()) {
    throw new Error(`Collection image path must be a file: ${filePath}`);
  }

  if (stat.size === 0) {
    throw new Error(`Collection image is empty: ${filePath}`);
  }
}

function parseCliArgs(argv: string[]): CreateGenesisCollectionOptions {
  const options: CreateGenesisCollectionOptions = {};

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];

    if (!token.startsWith("--")) {
      if (!options.imagePath) {
        options.imagePath = token;
      }
      continue;
    }

    const key = token.slice(2);
    const value = argv[i + 1];

    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for --${key}`);
    }

    switch (key) {
      case "imagePath":
      case "image":
        options.imagePath = value;
        break;
      default:
        throw new Error(`Unknown argument --${key}`);
    }

    i += 1;
  }

  return options;
}

function printUsage(): void {
  console.log("Create Genesis Collection");
  console.log("");
  console.log("Usage:");
  console.log("  npx ts-node scripts/createGenesisCollection.ts");
  console.log("  npx ts-node scripts/createGenesisCollection.ts --imagePath assets/collection-image.jpg");
  console.log("  npx ts-node scripts/createGenesisCollection.ts assets/collection-image.png");
}

function formatSolFromLamports(lamports: bigint): string {
  return (Number(lamports) / 1_000_000_000).toFixed(9);
}

function formatAmount(amount: { basisPoints: bigint; decimals: number }): string {
  return (Number(amount.basisPoints) / Math.pow(10, amount.decimals)).toFixed(amount.decimals);
}

export async function createGenesisCollection(
  options: CreateGenesisCollectionOptions = {}
): Promise<string> {
  // 1. Initialize UMI
  const umi = createUmi(MAINNET_RPC_URL)
    .use(mplCore());

  // 2. Load your wallet
  const wallet = umi.eddsa.createKeypairFromSecretKey(loadWallet());
  umi.use(keypairIdentity(wallet));
  umi.uploader = createBundlrUploader(umi);

  const walletPublicKeyString = wallet.publicKey.toString();
  const connection = new Connection(MAINNET_RPC_URL, "confirmed");
  const walletPublicKey = new PublicKey(walletPublicKeyString);

  const walletLamportsBefore = BigInt(await connection.getBalance(walletPublicKey));
  let bundlrBeforeText = "Unavailable (uploader is not Bundlr)";
  let bundlrBeforeBasisPoints: bigint | null = null;

  if (isBundlrUploader(umi.uploader)) {
    const bundlrBefore = await umi.uploader.getBalance();
    bundlrBeforeBasisPoints = bundlrBefore.basisPoints;
    bundlrBeforeText = `${formatAmount(bundlrBefore)} SOL`;
  }

  console.log(`Wallet balance before: ${formatSolFromLamports(walletLamportsBefore)} SOL`);
  console.log(`Bundlr balance before: ${bundlrBeforeText}`);

  // 3. Upload collection image to Arweave
  const imagePath = resolveImagePath(options.imagePath);
  assertImageFile(imagePath);
  const imageBuffer = fs.readFileSync(imagePath);
  const imageFile = createGenericFile(imageBuffer, path.basename(imagePath), {
    contentType: detectImageContentType(imagePath),
  });

  const [imageUri] = await umi.uploader.upload([imageFile]);

  console.log("Collection image uploaded:", imageUri);

  // 4. Build metadata JSON
  const metadata = {
    name: "West Coast Swing Genesis Collection",
    symbol: "WCSGEN",
    description:
      "The first-ever on-chain West Coast Swing dance video collection. Each NFT supports the dancers through on-chain royalties.",
    image: imageUri,
    attributes: [
      { trait_type: "style", value: "West Coast Swing" },
      { trait_type: "type", value: "dance_video_collection" },
      { trait_type: "era", value: "Genesis" },
    ],
  };

  // 5. Upload metadata JSON to Arweave
  const metadataFile = createGenericFile(
    Buffer.from(JSON.stringify(metadata)),
    "collection-metadata.json",
    { contentType: "application/json" }
  );

  const [metadataUri] = await umi.uploader.upload([metadataFile]);

  console.log("Collection metadata uploaded:", metadataUri);

  // 6. Create the Certified Collection
  const collectionSigner = generateSigner(umi);

  await createCollection(umi, {
    collection: collectionSigner,
    name: metadata.name,
    uri: metadataUri,
    updateAuthority: wallet.publicKey,
  }).sendAndConfirm(umi);

  const walletLamportsAfter = BigInt(await connection.getBalance(walletPublicKey));
  const walletDeltaLamports = walletLamportsAfter - walletLamportsBefore;

  let bundlrAfterText = "Unavailable (uploader is not Bundlr)";
  let bundlrDeltaText = "Unavailable (uploader is not Bundlr)";

  if (isBundlrUploader(umi.uploader)) {
    const bundlrAfter = await umi.uploader.getBalance();
    bundlrAfterText = `${formatAmount(bundlrAfter)} SOL`;

    if (bundlrBeforeBasisPoints !== null) {
      const bundlrDeltaBasisPoints = bundlrAfter.basisPoints - bundlrBeforeBasisPoints;
      bundlrDeltaText = `${formatAmount({
        basisPoints: bundlrDeltaBasisPoints,
        decimals: bundlrAfter.decimals,
      })} SOL`;
    }
  }

  console.log("Genesis Collection created!");
  console.log("Collection address:", collectionSigner.publicKey.toString());
  console.log(`Wallet balance after: ${formatSolFromLamports(walletLamportsAfter)} SOL`);
  console.log(`Wallet delta: ${formatSolFromLamports(walletDeltaLamports)} SOL`);
  console.log(`Bundlr balance after: ${bundlrAfterText}`);
  console.log(`Bundlr delta: ${bundlrDeltaText}`);

  return collectionSigner.publicKey.toString();
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.includes("--help") || args.includes("-h")) {
    printUsage();
    return;
  }

  const options = parseCliArgs(args);
  await createGenesisCollection(options);
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exit(1);
  });
}
