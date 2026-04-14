import fs from "fs";
import path from "path";
import { PublicKey } from "@solana/web3.js";
import { mintLimitedEditionSet, MintLimitedEditionSetInput } from "./mintLimitedEditionSet";
import { buildDancerRoyaltySplits } from "./royaltyHelper";
import { MetadataAttribute, NamedRoyaltyShare, RoyaltyCreator } from "./types";

export type MintLimitedEditionWithDancersConfig = Omit<
  MintLimitedEditionSetInput,
  "videoPath" | "thumbnailPath" | "creators"
> & {
  ownerWallet: string;
  ownerShare?: number;
  dancers: NamedRoyaltyShare[];
  additionalCreators?: RoyaltyCreator[];
  dancersFilePath?: string;
  videoPath: string;
  thumbnailPath: string;
  attributes?: MetadataAttribute[];
};

function resolveRelativePath(baseDir: string, inputPath: string): string {
  return path.isAbsolute(inputPath)
    ? inputPath
    : path.resolve(baseDir, inputPath);
}

type CliOptions = {
  dryRun?: boolean;
  configPath?: string;
  baseName?: string;
  description?: string;
  videoPath?: string;
  thumbnailPath?: string;
  editionTotal?: number;
  collectionAddress?: string;
  royaltyBps?: number;
  ownerWallet?: string;
  ownerShare?: number;
  dancersFilePath?: string;
  dancers?: NamedRoyaltyShare[];
  additionalCreators?: RoyaltyCreator[];
  attributes?: MetadataAttribute[];
};

function parseCliArgs(argv: string[]): CliOptions {
  const options: CliOptions = {};
  const dancers: NamedRoyaltyShare[] = [];
  const additionalCreators: RoyaltyCreator[] = [];
  const attributes: MetadataAttribute[] = [];

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];

    if (!token.startsWith("--")) {
      continue;
    }

    const key = token.slice(2);

    if (key === "dryRun") {
      options.dryRun = true;
      continue;
    }

    const value = argv[i + 1];

    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for --${key}`);
    }

    switch (key) {
      case "config":
        options.configPath = value;
        break;
      case "baseName":
        options.baseName = value;
        break;
      case "description":
        options.description = value;
        break;
      case "videoPath":
        options.videoPath = path.resolve(process.cwd(), value);
        break;
      case "thumbnailPath":
        options.thumbnailPath = path.resolve(process.cwd(), value);
        break;
      case "editionTotal":
        options.editionTotal = Number(value);
        break;
      case "collectionAddress":
        options.collectionAddress = value;
        break;
      case "royaltyBps":
        options.royaltyBps = Number(value);
        break;
      case "ownerWallet":
        options.ownerWallet = value;
        break;
      case "ownerShare":
        options.ownerShare = Number(value);
        break;
      case "dancersFilePath":
        options.dancersFilePath = path.resolve(process.cwd(), value);
        break;
      case "dancer": {
        const [name, shareText] = value.split(":");
        const share = Number(shareText);
        if (!name || !Number.isInteger(share)) {
          throw new Error(`Invalid --dancer value \"${value}\". Use Name:Share.`);
        }
        dancers.push({ name, share });
        break;
      }
      case "creator": {
        const [address, shareText] = value.split(":");
        const share = Number(shareText);
        if (!address || !Number.isInteger(share)) {
          throw new Error(`Invalid --creator value \"${value}\". Use Address:Share.`);
        }
        additionalCreators.push({ address, share });
        break;
      }
      case "attribute": {
        const [trait_type, ...rest] = value.split(":");
        const rawValue = rest.join(":");
        if (!trait_type || !rawValue) {
          throw new Error(`Invalid --attribute value \"${value}\". Use trait:value.`);
        }
        attributes.push({ trait_type, value: rawValue });
        break;
      }
      default:
        throw new Error(`Unknown argument --${key}`);
    }

    i += 1;
  }

  if (dancers.length > 0) {
    options.dancers = dancers;
  }
  if (additionalCreators.length > 0) {
    options.additionalCreators = additionalCreators;
  }
  if (attributes.length > 0) {
    options.attributes = attributes;
  }

  return options;
}

function applyCliOverrides(
  baseConfig: Partial<MintLimitedEditionWithDancersConfig>,
  overrides: CliOptions
): Partial<MintLimitedEditionWithDancersConfig> {
  const merged: Partial<MintLimitedEditionWithDancersConfig> = {
    ...baseConfig,
  };

  if (overrides.baseName !== undefined) merged.baseName = overrides.baseName;
  if (overrides.description !== undefined) merged.description = overrides.description;
  if (overrides.videoPath !== undefined) merged.videoPath = overrides.videoPath;
  if (overrides.thumbnailPath !== undefined) merged.thumbnailPath = overrides.thumbnailPath;
  if (overrides.editionTotal !== undefined) merged.editionTotal = overrides.editionTotal;
  if (overrides.collectionAddress !== undefined) merged.collectionAddress = overrides.collectionAddress;
  if (overrides.royaltyBps !== undefined) merged.royaltyBps = overrides.royaltyBps;
  if (overrides.ownerWallet !== undefined) merged.ownerWallet = overrides.ownerWallet;
  if (overrides.ownerShare !== undefined) merged.ownerShare = overrides.ownerShare;
  if (overrides.dancersFilePath !== undefined) merged.dancersFilePath = overrides.dancersFilePath;

  if (overrides.dancers) {
    merged.dancers = overrides.dancers;
  }
  if (overrides.additionalCreators) {
    merged.additionalCreators = overrides.additionalCreators;
  }
  if (overrides.attributes) {
    merged.attributes = overrides.attributes;
  }

  return merged;
}

function assertRequiredConfig(config: Partial<MintLimitedEditionWithDancersConfig>): asserts config is MintLimitedEditionWithDancersConfig {
  const requiredFields: Array<keyof MintLimitedEditionWithDancersConfig> = [
    "baseName",
    "description",
    "videoPath",
    "thumbnailPath",
    "editionTotal",
    "collectionAddress",
    "royaltyBps",
    "ownerWallet",
    "dancers",
  ];

  for (const field of requiredFields) {
    const value = config[field];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required field: ${field}`);
    }
  }
}

function printUsage(): void {
  console.log("Mint limited editions with dancer royalties");
  console.log("");
  console.log("Config mode:");
  console.log("  npx ts-node scripts/mintLimitedEditionWithDancers.ts --config config/mint-limited-edition.json");
  console.log("  npx ts-node scripts/mintLimitedEditionWithDancers.ts --config config/mint-limited-edition.json --dryRun");
  console.log("");
  console.log("Flag mode:");
  console.log("  npx ts-node scripts/mintLimitedEditionWithDancers.ts --baseName \"Jordan & Tatiana - Showcase\" --description \"WCS performance\" --videoPath assets/jt.mp4 --thumbnailPath assets/jt.jpg --editionTotal 9 --collectionAddress COLLECTION_PUBKEY --royaltyBps 500 --ownerWallet OWNER_PUBKEY --ownerShare 30 --dancer Jordan:35 --dancer Tatiana:35 --dancersFilePath config/dancers.json");
}

function printDryRunSummary(
  config: MintLimitedEditionWithDancersConfig,
  creators: RoyaltyCreator[]
): void {
  console.log("Dry run completed successfully.");
  console.log("No upload or mint transactions were executed.");
  console.log("");
  console.log("Resolved mint plan:");
  console.log(JSON.stringify({
    baseName: config.baseName,
    editionTotal: config.editionTotal,
    royaltyBps: config.royaltyBps,
    collectionAddress: config.collectionAddress,
    videoPath: config.videoPath,
    thumbnailPath: config.thumbnailPath,
    creators,
  }, null, 2));
}

function assertValidPublicKey(address: string, fieldName: string): void {
  try {
    new PublicKey(address).toBase58();
  } catch {
    throw new Error(`Invalid Solana public key in ${fieldName}: ${address}`);
  }
}

function assertFileExists(filePath: string, fieldName: string): void {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing file for ${fieldName}: ${filePath}`);
  }

  const stat = fs.statSync(filePath);
  if (!stat.isFile()) {
    throw new Error(`${fieldName} must be a file: ${filePath}`);
  }

  if (stat.size === 0) {
    throw new Error(`${fieldName} cannot be empty: ${filePath}`);
  }
}

function runPreflightChecks(config: MintLimitedEditionWithDancersConfig): void {
  if (!Number.isInteger(config.editionTotal) || config.editionTotal <= 0) {
    throw new Error(`editionTotal must be a positive integer. Received ${config.editionTotal}.`);
  }

  if (!Number.isInteger(config.royaltyBps) || config.royaltyBps < 0 || config.royaltyBps > 10_000) {
    throw new Error(`royaltyBps must be an integer between 0 and 10000. Received ${config.royaltyBps}.`);
  }

  assertValidPublicKey(config.collectionAddress, "collectionAddress");
  assertValidPublicKey(config.ownerWallet, "ownerWallet");

  assertFileExists(config.videoPath, "videoPath");
  assertFileExists(config.thumbnailPath, "thumbnailPath");

  if (config.dancersFilePath) {
    assertFileExists(config.dancersFilePath, "dancersFilePath");
  }
}

function loadMintConfig(configPath: string): MintLimitedEditionWithDancersConfig {
  const resolvedConfigPath = path.resolve(process.cwd(), configPath);

  if (!fs.existsSync(resolvedConfigPath)) {
    throw new Error(`Mint config not found at ${resolvedConfigPath}`);
  }

  const configDirectory = path.dirname(resolvedConfigPath);
  const parsed = JSON.parse(fs.readFileSync(resolvedConfigPath, "utf8")) as MintLimitedEditionWithDancersConfig;

  return {
    ...parsed,
    videoPath: resolveRelativePath(configDirectory, parsed.videoPath),
    thumbnailPath: resolveRelativePath(configDirectory, parsed.thumbnailPath),
    dancersFilePath: parsed.dancersFilePath
      ? resolveRelativePath(configDirectory, parsed.dancersFilePath)
      : undefined,
  };
}

export async function mintLimitedEditionWithDancers(
  config: MintLimitedEditionWithDancersConfig
): Promise<string[]> {
  runPreflightChecks(config);

  const creators = buildDancerRoyaltySplits({
    owner: config.ownerWallet,
    ownerShare: config.ownerShare,
    dancers: config.dancers,
    additionalCreators: config.additionalCreators,
    dancersFilePath: config.dancersFilePath,
  });

  return mintLimitedEditionSet({
    baseName: config.baseName,
    description: config.description,
    videoPath: config.videoPath,
    thumbnailPath: config.thumbnailPath,
    attributes: config.attributes,
    editionTotal: config.editionTotal,
    collectionAddress: config.collectionAddress,
    creators,
    royaltyBps: config.royaltyBps,
  });
}

export function resolveCreatorsForMint(
  config: MintLimitedEditionWithDancersConfig
): RoyaltyCreator[] {
  runPreflightChecks(config);

  return buildDancerRoyaltySplits({
    owner: config.ownerWallet,
    ownerShare: config.ownerShare,
    dancers: config.dancers,
    additionalCreators: config.additionalCreators,
    dancersFilePath: config.dancersFilePath,
  });
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    printUsage();
    process.exit(0);
  }

  if (!args[0].startsWith("--")) {
    args.unshift("--config");
  }

  const options = parseCliArgs(args);

  let config: Partial<MintLimitedEditionWithDancersConfig> = {};

  if (options.configPath) {
    config = loadMintConfig(options.configPath);
  }

  config = applyCliOverrides(config, options);
  assertRequiredConfig(config);

  if (options.dryRun) {
    const creators = resolveCreatorsForMint(config);
    printDryRunSummary(config, creators);
    process.exit(0);
  }

  const mintAddresses = await mintLimitedEditionWithDancers(config);

  console.log("Minted edition set:", mintAddresses);
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exit(1);
  });
}