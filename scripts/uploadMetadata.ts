import fs from "fs";
import path from "path";
import { createGenericFile } from "@metaplex-foundation/umi";
import { createUmiInstance } from "./config";
import { MetadataAttribute } from "./types";

type UploadMetadataInput = {
  name: string;
  description: string;
  videoUri: string;
  thumbnailUri: string;
  attributes?: MetadataAttribute[];
};

/**
 * Builds and uploads metadata JSON for a video NFT.
 * Returns the metadata URI.
 */
export async function uploadMetadata({
  name,
  description,
  videoUri,
  thumbnailUri,
  attributes = [],
}: UploadMetadataInput): Promise<string> {
  const umi = createUmiInstance();

  // Build metadata JSON object
  const metadata = {
    name,
    symbol: "WCSGEN",
    description,
    image: thumbnailUri,
    animation_url: videoUri,
    attributes,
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

  // Convert JSON to file
  const metadataBuffer = Buffer.from(JSON.stringify(metadata, null, 2));
  const metadataFile = createGenericFile(
    metadataBuffer,
    `${name.replace(/\s+/g, "_").toLowerCase()}_metadata.json`,
    { contentType: "application/json" }
  );

  // Upload to Arweave
  const [metadataUri] = await umi.uploader.upload([metadataFile]);

  console.log("Metadata uploaded:", metadataUri);

  return metadataUri;
}

// Example usage when running directly
if (require.main === module) {
  (async () => {
    const result = await uploadMetadata({
      name: "Sample Dance NFT",
      description: "A sample West Coast Swing performance.",
      videoUri: "https://arweave.net/VIDEO_URI",
      thumbnailUri: "https://arweave.net/THUMBNAIL_URI",
      attributes: [
        { trait_type: "style", value: "West Coast Swing" },
        { trait_type: "level", value: "Champion" },
      ],
    });

    console.log("Upload result:", result);
  })();
}
