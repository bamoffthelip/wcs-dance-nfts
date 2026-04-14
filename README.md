# West Coast Swing Dance NFT Collection

The first-ever West Coast Swing NFT dance video collection.

## Project Goals

1. **Collectible Dance Videos** - Mint unique NFTs featuring high-level WCS dancers
2. **Royalties for Dancers** - Support dancers by assigning royalties to performers
3. **Community Onboarding** - Introduce the dance community to cryptocurrency
4. **Future Roadmap**:
   - NFT tickets for events, competitions, social dances
   - Private and group lesson passes
   - Community fungible token

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and configure:
   ```bash
   cp .env.example .env
   ```

3. Add your wallet keypair and RPC endpoint to `.env`

## Directory Structure

```
wcs-dance-nfts/
├── scripts/          # Minting and utility scripts
├── metadata/         # NFT metadata JSON files
├── assets/           # Video references and thumbnails
├── config/           # Configuration files
└── docs/             # Project documentation
```

## Minting Workflow

1. Upload video to IPFS/Arweave
2. Create metadata JSON in `metadata/`
3. Run minting script: `npm run mint`
4. Verify collection: `npm run verify`

## Blockchain

Built on Solana using Metaplex Token Metadata standard.
