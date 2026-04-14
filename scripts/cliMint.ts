import { mintLimitedEditionSet } from "./mintLimitedEditionSet";

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 4) {
    console.log("Usage:");
    console.log("node scripts/cliMint.js <baseName> <videoPath> <thumbnailPath> <editionTotal>");
    process.exit(1);
  }

  const [baseName, videoPath, thumbnailPath, editionTotalStr] = args;
  const editionTotal = parseInt(editionTotalStr);

  const result = await mintLimitedEditionSet({
    baseName,
    description: `${baseName} – Limited Edition Video NFT`,
    videoPath,
    thumbnailPath,
    attributes: [
      { trait_type: "style", value: "West Coast Swing" },
      { trait_type: "collection", value: "Genesis" },
    ],
    editionTotal,
    collectionAddress: "REPLACE_WITH_COLLECTION_ADDRESS",
    creators: [
      { address: "YOUR_WALLET", share: 100 },
    ],
    royaltyBps: 500,
  });

  console.log("Minted NFTs:", result);
}

main();
