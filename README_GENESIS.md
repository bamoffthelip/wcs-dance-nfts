# West Coast Swing – Genesis Collection Setup

This document explains how to create the Genesis Certified Collection and mint limited‑edition video NFTs using the UMI + Metaplex Core toolkit.

---

## 1. Prerequisites

- Node 20+
- Solana CLI installed in WSL
- Wallet located at ~/.config/solana/id.json
- RPC set to devnet or mainnet

Check your wallet:

solana address

---

## 2. Create the Genesis Collection

Run:

npx ts-node scripts/createGenesisCollection.ts

With custom image filename/path:

npx ts-node scripts/createGenesisCollection.ts --imagePath assets/my-genesis-cover.png

This will:
- Upload the collection image
- Upload the collection metadata JSON
- Create a Certified Collection on Solana
- Output the collection address

Save the collection address for minting.

---

## 3. Mint a Limited Edition Video NFT Set

Option A - config file:

npx ts-node scripts/mintLimitedEditionWithDancers.ts config/mint-limited-edition.json

or

npm run mint:limited:config

Dry run (validation only, no uploads or mints):

npm run mint:limited:dryrun

Option B - direct CLI flags:

npx ts-node scripts/mintLimitedEditionWithDancers.ts --baseName "Jordan & Tatiana - Improv Showcase" --description "A limited-edition West Coast Swing performance video." --videoPath assets/jt_showcase.mp4 --thumbnailPath assets/jt_showcase.jpg --editionTotal 9 --collectionAddress COLLECTION_PUBKEY --royaltyBps 500 --ownerWallet OWNER_WALLET_PUBKEY --ownerShare 30 --dancer Jordan:35 --dancer Tatiana:35 --dancersFilePath config/dancers.json --attribute style:West Coast Swing --attribute level:Champion

This script will:
- Upload your video + thumbnail to Arweave
- Upload metadata JSON
- Mint all editions (e.g., 1/9 … 9/9)
- Resolve dancer wallets from config/dancers.json
- Build royalty creators from owner + dancer shares
- Return all mint addresses

You can combine both approaches by using --config and overriding selected fields with flags.
Add --dryRun to any command to run preflight checks and preview resolved royalty creators without minting.

Config shape example:

```json
{
  "baseName": "Jordan & Tatiana - Improv Showcase",
  "description": "A limited-edition West Coast Swing performance video.",
  "videoPath": "../assets/jt_showcase.mp4",
  "thumbnailPath": "../assets/jt_showcase.jpg",
  "editionTotal": 9,
  "collectionAddress": "COLLECTION_PUBKEY",
  "royaltyBps": 500,
  "ownerWallet": "OWNER_WALLET_PUBKEY",
  "ownerShare": 30,
  "dancers": [
    { "name": "Jordan", "share": 35 },
    { "name": "Tatiana", "share": 35 }
  ]
}
```

---

## 4. Folder Structure

assets/          → video files + thumbnails  
metadata/        → metadata templates (optional)  
scripts/         → blockchain scripts  
config/          → RPC + wallet config  
docs/            → documentation  

---

## 5. Customizing Edition Sizes

Edit the `editionTotal` field in your mint config JSON.

Example:

editionTotal: 9

---

## 6. Royalty Splits

Creators are built from the owner wallet and dancer shares in your config file.

Example:

```json
{
  "ownerWallet": "YOUR_WALLET",
  "ownerShare": 30,
  "dancers": [
    { "name": "Jordan", "share": 35 },
    { "name": "Tatiana", "share": 35 }
  ]
}
```

Total must equal 100.

---

## 7. Troubleshooting

- Ensure your wallet has SOL for fees
- Ensure video files exist in /assets
- Ensure RPC is reachable
