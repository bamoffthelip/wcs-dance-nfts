import {
  generateSigner,
  publicKey,
} from "@metaplex-foundation/umi";
import {
  create,
} from "@metaplex-foundation/mpl-core";
import { createUmiInstance } from "./config";
import { RoyaltyCreator } from "./types";

export type MintSingleEditionInput = {
  baseName: string;
  editionNumber: number;
  editionTotal: number;
  metadataUri: string;
  collectionAddress: string;
  creators: RoyaltyCreator[];
  royaltyBps: number;
};

/**
 * Mints a single NFT belonging to a Certified Collection.
 * Includes a serial number in the name, e.g. "(3/9)".
 */
export async function mintSingleEdition({
  baseName,
  editionNumber,
  editionTotal,
  metadataUri,
  collectionAddress,
  creators,
  royaltyBps,
}: MintSingleEditionInput): Promise<string> {
  const umi = createUmiInstance();

  // Create a new mint address for this NFT
  const nftSigner = generateSigner(umi);

  // Build the full name with serial number
  const serialNumber = String(editionNumber).padStart(3, "0");
  const fullName = `${baseName} - #${serialNumber} (${editionNumber}/${editionTotal})`;

  console.log(`Minting edition ${editionNumber}/${editionTotal}: ${fullName}`);

  // Mint the NFT
  await create(umi, {
    asset: nftSigner,
    name: fullName,
    uri: metadataUri,
    collection: {
      publicKey: publicKey(collectionAddress),
      oracles: [],
      lifecycleHooks: [],
    },
    plugins: [
      {
        type: "Royalties",
        basisPoints: royaltyBps,
        creators: creators.map((creator) => ({
          address: publicKey(creator.address),
          percentage: creator.share,
        })),
        ruleSet: {
          type: "None",
        },
      },
    ],
  }).sendAndConfirm(umi);

  console.log("NFT minted:", nftSigner.publicKey.toString());

  return nftSigner.publicKey.toString();
}

// Example usage when running directly
if (require.main === module) {
  (async () => {
    const result = await mintSingleEdition({
      baseName: "Jordan & Tatiana – Improv Showcase – #001",
      editionNumber: 1,
      editionTotal: 9,
      metadataUri: "https://arweave.net/METADATA_URI",
      collectionAddress: "COLLECTION_PUBKEY",
      creators: [
        {
          address: "YOUR_WALLET_PUBKEY",
          share: 100,
        },
      ],
      royaltyBps: 500, // 5%
    });

    console.log("Minted NFT:", result);
  })();
}
