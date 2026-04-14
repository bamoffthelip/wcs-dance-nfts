// pages/api/mint.ts
import type { NextApiRequest, NextApiResponse } from "next";
import { mintLimitedEditionSet } from "../../scripts/mintLimitedEditionSet";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).end();

  const { baseName, description, editionTotal, collectionAddress, creators } = req.body;

  // For now, assume files are already in /assets or pre-uploaded.
  // Later you can wire up actual file upload.
  try {
    const mintAddresses = await mintLimitedEditionSet({
      baseName,
      description,
      videoPath: "./assets/sample-video.mp4",
      thumbnailPath: "./assets/sample-thumbnail.jpg",
      attributes: [],
      editionTotal,
      collectionAddress,
      creators,
      royaltyBps: 500,
    });

    res.status(200).json({ mintAddresses });
  } catch (e: any) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
}
