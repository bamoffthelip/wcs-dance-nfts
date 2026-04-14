import fs from "fs";
import path from "path";
import { createGenericFile } from "@metaplex-foundation/umi";
import { fetchAsset, fetchCollection, update, validateUpdate } from "@metaplex-foundation/mpl-core";
import { createUmiInstance } from "./config";
import { MetadataAttribute } from "./types";

type RepairOptions = {
  configPath: string;
  reportPath: string;
  metadataUri?: string;
  dryRun: boolean;
};

type MintConfig = {
  baseName: string;
  description: string;
  collectionAddress: string;
  attributes?: MetadataAttribute[];
};

type MintReport = {
  series: {
    baseName: string;
    description: string;
    collectionAddress: string;
  };
  assets: {
    videoUri: string;
    thumbnailUri: string;
    metadataUri: string;
  };
  editions: Array<{
    edition: number;
    mintAddress: string;
  }>;
  repair?: {
    repairedAt: string;
    gatewayBase: string;
    metadataUri: string;
    originalMetadataUri: string;
  };
};

const GATEWAY_BASE = "https://gateway.irys.xyz";

function parseCliArgs(argv: string[]): RepairOptions {
  let configPath = "config/mint-limited-edition.json";
  let reportPath = "metadata/mint-report-2026-03-29-wcs-video-nft-2.json";
  let metadataUri: string | undefined;
  let dryRun = false;

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    if (token === "--dryRun") {
      dryRun = true;
      continue;
    }

    if (token === "--config") {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error("Missing value for --config");
      }
      configPath = value;
      index += 1;
      continue;
    }

    if (token === "--report") {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error("Missing value for --report");
      }
      reportPath = value;
      index += 1;
      continue;
    }

    if (token === "--metadataUri") {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error("Missing value for --metadataUri");
      }
      metadataUri = value;
      index += 1;
      continue;
    }

    if (token === "--help" || token === "-h") {
      printUsage();
      process.exit(0);
    }

    throw new Error(`Unknown argument: ${token}`);
  }

  return {
    configPath: path.resolve(process.cwd(), configPath),
    reportPath: path.resolve(process.cwd(), reportPath),
    metadataUri,
    dryRun,
  };
}

function printUsage(): void {
  console.log("Repair existing mint metadata URIs using a stable gateway.");
  console.log("");
  console.log("Usage:");
  console.log("  npx ts-node scripts/repairMintMetadata.ts --config config/mint-limited-edition.json --report metadata/mint-report-2026-03-29-wcs-video-nft-2.json");
  console.log("  npx ts-node scripts/repairMintMetadata.ts --metadataUri https://gateway.irys.xyz/<txid>");
  console.log("  npx ts-node scripts/repairMintMetadata.ts --dryRun");
}

function readJsonFile<T>(filePath: string): T {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function writeJsonFile(filePath: string, value: unknown): void {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function extractTxId(uri: string): string {
  const trimmed = uri.trim();
  const match = trimmed.match(/\/([^/?#]+)(?:[?#].*)?$/);

  if (!match || !match[1]) {
    throw new Error(`Unable to extract transaction id from URI: ${uri}`);
  }

  return match[1];
}

function toGatewayUri(uri: string): string {
  return `${GATEWAY_BASE}/${extractTxId(uri)}`;
}

function slugifyFileName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function buildRepairedMetadata(config: MintConfig, report: MintReport) {
  const videoUri = toGatewayUri(report.assets.videoUri);
  const thumbnailUri = toGatewayUri(report.assets.thumbnailUri);

  return {
    name: config.baseName,
    symbol: "WCSGEN",
    description: config.description,
    image: thumbnailUri,
    animation_url: videoUri,
    attributes: config.attributes ?? [],
    properties: {
      category: "video",
      files: [
        {
          uri: videoUri,
          type: "video/mp4",
        },
        {
          uri: thumbnailUri,
          type: "image/jpeg",
        },
      ],
    },
  };
}

async function uploadRepairedMetadata(config: MintConfig, report: MintReport, reportPath: string): Promise<string> {
  const umi = createUmiInstance();
  const repairedMetadata = buildRepairedMetadata(config, report);
  const metadataDir = path.dirname(reportPath);
  const metadataFileName = `${slugifyFileName(config.baseName)}-repaired-metadata.json`;
  const localMetadataPath = path.join(metadataDir, metadataFileName);

  writeJsonFile(localMetadataPath, repairedMetadata);

  const metadataBuffer = Buffer.from(JSON.stringify(repairedMetadata, null, 2));
  const metadataFile = createGenericFile(metadataBuffer, metadataFileName, {
    contentType: "application/json",
  });

  const [uploadedMetadataUri] = await umi.uploader.upload([metadataFile]);
  const repairedMetadataUri = toGatewayUri(uploadedMetadataUri);

  console.log("Repaired local metadata file:", localMetadataPath);
  console.log("Uploaded repaired metadata:", uploadedMetadataUri);
  console.log("Preferred repaired metadata URI:", repairedMetadataUri);

  return repairedMetadataUri;
}

async function updateAssetUris(report: MintReport, repairedMetadataUri: string, dryRun: boolean): Promise<void> {
  const umi = createUmiInstance();
  const collection = await fetchCollection(umi, report.series.collectionAddress);

  for (const edition of report.editions) {
    const asset = await fetchAsset(umi, edition.mintAddress);
    const validation = await validateUpdate(umi, {
      authority: umi.identity.publicKey,
      asset,
      collection,
    });

    if (validation) {
      throw new Error(`Update validation failed for edition ${edition.edition} (${edition.mintAddress}): ${validation}`);
    }

    if (dryRun) {
      console.log(`Dry run: edition ${edition.edition} would update to ${repairedMetadataUri}`);
      continue;
    }

    console.log(`Updating edition ${edition.edition}: ${edition.mintAddress}`);
    await update(umi, {
      asset,
      collection,
      uri: repairedMetadataUri,
    }).sendAndConfirm(umi);
  }
}

function updateReportFile(reportPath: string, report: MintReport, repairedMetadataUri: string): void {
  const nextReport: MintReport = {
    ...report,
    assets: {
      ...report.assets,
      videoUri: toGatewayUri(report.assets.videoUri),
      thumbnailUri: toGatewayUri(report.assets.thumbnailUri),
      metadataUri: repairedMetadataUri,
    },
    repair: {
      repairedAt: new Date().toISOString(),
      gatewayBase: GATEWAY_BASE,
      metadataUri: repairedMetadataUri,
      originalMetadataUri: report.assets.metadataUri,
    },
  };

  writeJsonFile(reportPath, nextReport);
}

async function main(): Promise<void> {
  const options = parseCliArgs(process.argv.slice(2));
  const config = readJsonFile<MintConfig>(options.configPath);
  const report = readJsonFile<MintReport>(options.reportPath);

  const repairedMetadataUri = options.metadataUri
    ? options.metadataUri
    : await uploadRepairedMetadata(config, report, options.reportPath);

  if (options.metadataUri) {
    console.log("Using pre-uploaded repaired metadata URI:", repairedMetadataUri);
  }

  await updateAssetUris(report, repairedMetadataUri, options.dryRun);

  if (!options.dryRun) {
    updateReportFile(options.reportPath, report, repairedMetadataUri);
    console.log("Mint report updated:", options.reportPath);
  }

  console.log(options.dryRun ? "Repair dry run completed." : "Repair completed successfully.");
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exit(1);
  });
}