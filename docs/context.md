

# West Coast Swing NFT Ecosystem — Project Context

This document provides the essential context for the WCS Dance NFT project so that AI assistants (such as GitHub Copilot in VS Code) can understand the architecture, goals, and technical structure of the system. This ensures consistent, accurate support across tools.

# 1. Project Overview

This project implements a full NFT ecosystem for the global West Coast Swing (WCS) dance community. It uses:

- Solana
- UMI
- Metaplex Core
- Arweave (via Bundlr)
- Next.js (for UI)

The system supports:

- Certified Collections
- Limited‑edition video NFTs with serial numbers
- Configurable edition sizes
- Dancer royalty splits
- Event ticket NFTs
- NFT airdrops
- A minting UI
- Dancer wallet management

The long‑term vision is a scalable, community‑driven ecosystem that empowers dancers, event organizers, and collectors.

# 2. Folder Structure

```
wcs-dance-nfts/
├── assets/              # Video files, thumbnails, collection images
├── config/              # RPC, wallet, dancer config
├── docs/                # Documentation (including this file)
├── metadata/            # Metadata templates and mint logs
├── scripts/             # All blockchain scripts
├── package.json
└── tsconfig.json
```

# 3. Blockchain Scripts (UMI + Metaplex Core)

All scripts live in /scripts.

## 3.1 config.ts
Sets up:
- UMI instance
- Wallet identity (from ~/.config/solana/id.json)
- RPC endpoint
- Bundlr uploader
- Metaplex Core plugin

## 3.2 createGenesisCollection.ts
Creates the Certified Collection:
- Uploads collection image
- Uploads metadata json
- Creates the collection on Solana
- Outputs the collection address

## 3.3 uploadMedia.ts
Uploads:
- Video file → Arweave
- Thumbnail → Arweave

Returns both URIs.

## 3.4 uploadMetadata.ts
Builds metadata json:
- name
- description
- animation_url (video)
- image (thumbnail)
- attributes

Uploads json to Arweave and returns metadata URI.

## 3.5 mintSingleEdition.ts
Mints one NFT:
- Adds serial number (editionNumber/editionTotal)
- Attaches to Certified Collection
- Applies royalty splits

## 3.6 mintLimitedEditionSet.ts
Mints a full limited‑edition set:
- Uploads media
- Uploads metadata
- Loops through edition numbers
- Calls mintSingleEdition for each
- Returns all mint addresses

# 4. Next.js Minting UI

A /mint page allows:

- Entering base name, description, edition size
- Triggering minting via /api/mint
- Displaying minted NFT addresses

The API route calls mintLimitedEditionSet.

# 5. Dancer Wallet Management

Stored in:

config/dancers.json

Example:

```json
[
{ "name": "Jordan", "wallet": "WALLET_PUBKEY" },
{ "name": "Tatiana", "wallet": "WALLET_PUBKEY" }
]
```

Helper functions:

- loadDancers()
- findDancers(names[])

Used to build royalty splits dynamically.

# 6. Event Ticket NFTs

A separate script (mintTicket.ts) mints 1/1 NFTs representing event tickets.

Metadata includes:

- event name
- date
- ticket number
- attributes for event/tier/etc.

# 7. NFT Airdrop Scripts

airdropNfts.ts transfers NFTs to a list of recipient wallets.

Supports:

- one‑to‑one mapping of NFTs → recipients
- future expansion for CSV import

# 8. Edition Model

All video NFTs use:

- Limited editions
- Serial numbers in the name
- Configurable edition size (default 9)

Example name:

```
Jordan & Tatiana – Improv Showcase – #001 (3/9)
```

# 9. Royalty Splits

Royalty structure is flexible and can include:

- Owner
- Lead dancer
- Follow dancer
- Videographer
- Event organizer

Helper: royaltyHelper.ts

Total shares must equal 100.

# 10. Goals for AI Assistance

AI tools should help with:

## A. Next.js minting UI
- File uploads
- Dancer selection
- Edition size input
- Minting progress display

## B. Dancer wallet management
- Adding/editing dancers
- Selecting dancers for royalty splits
- Validating wallet addresses

## C. Event ticket NFTs
- Ticket metadata templates
- Ticket minting UI
- Ticket verification logic

## E. Airdrop scripts
- NFT airdrops
- CSV import
- Bulk transfers

(D is intentionally deferred: community token)

# 11. Development Environment

- Project lives in WSL
- Solana CLI installed in WSL
- Wallet at ~/.config/solana/id.json
- Node scripts run via:

```
node scripts/<script>.ts
```

# 12. Summary

This project is a modular, scalable Solana NFT ecosystem built for the West Coast Swing community. All scripts, UI components, and helpers should follow the architecture described above.

AI assistants should use this file as the authoritative context when generating code, UI components, or documentation for this project.