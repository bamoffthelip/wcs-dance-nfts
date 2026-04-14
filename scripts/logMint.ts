import fs from "fs";
import path from "path";

export function logMint(baseName: string, mintAddresses: string[]): void {
  const logPath = path.join("metadata", "mint-log.json");

  let existing: Array<{ baseName: string; mintedAt: string; mintAddresses: string[] }> = [];
  if (fs.existsSync(logPath)) {
    existing = JSON.parse(fs.readFileSync(logPath, "utf8")) as Array<{
      baseName: string;
      mintedAt: string;
      mintAddresses: string[];
    }>;
  }

  existing.push({
    baseName,
    mintedAt: new Date().toISOString(),
    mintAddresses,
  });

  fs.writeFileSync(logPath, JSON.stringify(existing, null, 2));
  console.log("Mint log updated:", logPath);
}
