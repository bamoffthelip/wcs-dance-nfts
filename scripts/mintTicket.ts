import { uploadMetadata } from "./uploadMetadata";
import { mintSingleEdition } from "./mintSingleEdition";
import { MetadataAttribute } from "./types";

type MintTicketInput = {
  eventName: string;
  eventDate: string;
  ticketNumber: number;
  collectionAddress: string;
  ownerWallet: string;
};

export async function mintTicket({
  eventName,
  eventDate,
  ticketNumber,
  collectionAddress,
  ownerWallet,
}: MintTicketInput): Promise<string> {
  const attributes: MetadataAttribute[] = [
    { trait_type: "type", value: "ticket" },
    { trait_type: "event", value: eventName },
    { trait_type: "date", value: eventDate },
  ];

  const metadataUri = await uploadMetadata({
    name: `${eventName} – Ticket #${ticketNumber}`,
    description: `Ticket #${ticketNumber} for ${eventName} on ${eventDate}`,
    videoUri: "", // no video needed
    thumbnailUri: "https://arweave.net/YOUR_EVENT_IMAGE",
    attributes,
  });

  const mintAddress = await mintSingleEdition({
    baseName: `${eventName} – Ticket #${ticketNumber}`,
    editionNumber: 1,
    editionTotal: 1,
    metadataUri,
    collectionAddress,
    creators: [{ address: ownerWallet, share: 100 }],
    royaltyBps: 0,
  });

  return mintAddress;
}
