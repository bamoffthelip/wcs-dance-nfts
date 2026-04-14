import { createUmiInstance } from "./config";
import { publicKey } from "@metaplex-foundation/umi";
import { transferV1 } from "@metaplex-foundation/mpl-core";

export async function airdropNfts({
  mintAddresses,
  recipientWallets,
}: {
  mintAddresses: string[];
  recipientWallets: string[];
}) {
  const umi = createUmiInstance();

  if (mintAddresses.length !== recipientWallets.length) {
    throw new Error("mintAddresses and recipientWallets must be same length");
  }

  for (let i = 0; i < mintAddresses.length; i++) {
    const mint = publicKey(mintAddresses[i]);
    const recipient = publicKey(recipientWallets[i]);

    console.log(`Transferring ${mintAddresses[i]} to ${recipientWallets[i]}...`);

    await transferV1(umi, {
      asset: mint,
      newOwner: recipient,
    }).sendAndConfirm(umi);
  }

  console.log("Airdrop complete.");
}
