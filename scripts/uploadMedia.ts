import fs from "fs";
import path from "path";
import { createGenericFile } from "@metaplex-foundation/umi";
import { createUmiInstance } from "./config";

function assertMediaFile(filePath: string, fieldName: string): void {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing ${fieldName}: ${filePath}`);
  }

  const stat = fs.statSync(filePath);
  if (!stat.isFile()) {
    throw new Error(`${fieldName} must be a file: ${filePath}`);
  }

  if (stat.size === 0) {
    throw new Error(`${fieldName} cannot be empty: ${filePath}`);
  }
}

/**
 * Uploads a video file and thumbnail image to Arweave via Bundlr.
 * Returns their public URIs.
 */
export async function uploadMedia(
  videoPath: string,
  thumbnailPath: string
) {
  assertMediaFile(videoPath, "videoPath");
  assertMediaFile(thumbnailPath, "thumbnailPath");

  const umi = createUmiInstance();

  // Load video file
  const videoBuffer = fs.readFileSync(videoPath);
  const videoFile = createGenericFile(videoBuffer, path.basename(videoPath), {
    contentType: "video/mp4",
  });

  // Load thumbnail file
  const thumbBuffer = fs.readFileSync(thumbnailPath);
  const thumbFile = createGenericFile(
    thumbBuffer,
    path.basename(thumbnailPath),
    {
      contentType: "image/jpeg",
    }
  );

  // Upload both files to Arweave
  const [videoUri] = await umi.uploader.upload([videoFile]);
  const [thumbnailUri] = await umi.uploader.upload([thumbFile]);

  console.log("Video uploaded:", videoUri);
  console.log("Thumbnail uploaded:", thumbnailUri);

  return {
    videoUri,
    thumbnailUri,
  };
}

// Example usage when running directly
if (require.main === module) {
  (async () => {
    const result = await uploadMedia(
      "./assets/sample-video.mp4",
      "./assets/sample-thumbnail.jpg"
    );
    console.log("Upload result:", result);
  })();
}
