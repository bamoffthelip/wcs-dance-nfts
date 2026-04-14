import fs from "fs";
import path from "path";
import { PublicKey } from "@solana/web3.js";

export type Dancer = { name: string; wallet: string };

const DEFAULT_DANCERS_PATH = path.resolve(process.cwd(), "config", "dancers.json");

function assertValidWalletAddress(wallet: string, context: string): void {
  try {
    // PublicKey constructor throws for invalid base58 or invalid key length.
    // Re-serialize to catch malformed but parseable variants.
    new PublicKey(wallet).toBase58();
  } catch {
    throw new Error(`Invalid Solana wallet address for ${context}: ${wallet}`);
  }
}

export function loadDancers(filePath = DEFAULT_DANCERS_PATH): Dancer[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `Dancer config not found at ${filePath}. Create config/dancers.json from config/dancers.example.json.`
    );
  }

  const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown;

  if (!Array.isArray(parsed)) {
    throw new Error(`Dancer config at ${filePath} must be a JSON array.`);
  }

  return parsed.map((entry, index) => {
    if (
      !entry ||
      typeof entry !== "object" ||
      typeof (entry as Dancer).name !== "string" ||
      typeof (entry as Dancer).wallet !== "string"
    ) {
      throw new Error(`Invalid dancer entry at index ${index} in ${filePath}.`);
    }

    const name = (entry as Dancer).name.trim();
    const wallet = (entry as Dancer).wallet.trim();

    if (!name) {
      throw new Error(`Dancer entry at index ${index} in ${filePath} has an empty name.`);
    }

    assertValidWalletAddress(wallet, `dancer \"${name}\"`);

    return { name, wallet };
  });
}

export function findDancers(names: string[], filePath?: string): Dancer[] {
  const dancers = loadDancers(filePath);
  const dancersByName = new Map(
    dancers.map((dancer) => [dancer.name.toLowerCase(), dancer])
  );

  return names.map((name) => {
    const dancer = dancersByName.get(name.trim().toLowerCase());

    if (!dancer) {
      throw new Error(
        `Dancer \"${name}\" was not found in ${filePath || DEFAULT_DANCERS_PATH}.`
      );
    }

    return dancer;
  });
}
