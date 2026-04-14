import { uploadMedia } from "./uploadMedia";
import { uploadMetadata } from "./uploadMetadata";
import { mintSingleEdition } from "./mintSingleEdition";
import { logMint } from "./logMint";
import { MetadataAttribute, RoyaltyCreator } from "./types";

export type MintLimitedEditionSetInput = {
  baseName: string;
  description: string;
  videoPath: string;
  thumbnailPath: string;
  attributes?: MetadataAttribute[];
  editionTotal: number;
  collectionAddress: string;
  creators: RoyaltyCreator[];
  royaltyBps: number;
};

/**
 * Mints a full limited edition set of NFTs for a single dance video.
 * Handles:
 *  - Uploading video + thumbnail
 *  - Uploading metadata JSON
 *  - Minting each edition with serial numbers
 */
export async function mintLimitedEditionSet({
  baseName,
  description,
  videoPath,
  thumbnailPath,
  attributes = [],
  editionTotal,
  collectionAddress,
  creators,
  royaltyBps,
}: MintLimitedEditionSetInput): Promise<string[]> {
  console.log("Uploading media to Arweave...");
  const { videoUri, thumbnailUri } = await uploadMedia(videoPath, thumbnailPath);

  console.log("Uploading metadata to Arweave...");
  const metadataUri = await uploadMetadata({
    name: baseName,
    description,
    videoUri,
    thumbnailUri,
    attributes,
  });

  console.log(`Minting ${editionTotal} editions...`);

  const mintAddresses = [];

  for (let i = 1; i <= editionTotal; i++) {
    const mintAddress = await mintSingleEdition({
      baseName,
      editionNumber: i,
      editionTotal,
      metadataUri,
      collectionAddress,
      creators,
      royaltyBps,
    });

    mintAddresses.push(mintAddress);
  }

  console.log("All editions minted successfully!");
  console.log(mintAddresses);

  logMint(baseName, mintAddresses);

  return mintAddresses;
}

// Example usage when running directly
if (require.main === module) {
  (async () => {
    const result = await mintLimitedEditionSet({
      baseName: "Jordan & Tatiana – Improv Showcase – #001",
      description: "A legendary West Coast Swing performance captured on video.",
      videoPath: "./assets/jt_showcase.mp4",
      thumbnailPath: "./assets/jt_showcase.jpg",
      attributes: [
        { trait_type: "style", value: "West Coast Swing" },
        { trait_type: "level", value: "Champion" },
      ],
      editionTotal: 9,
      collectionAddress: "COLLECTION_PUBKEY_HERE",
      creators: [
        { address: "YOUR_WALLET_PUBKEY", share: 100 },
      ],
      royaltyBps: 500, // 5%
    });

    console.log("Minted edition set:", result);
  })();
}
