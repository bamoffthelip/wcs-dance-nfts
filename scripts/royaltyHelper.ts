import { findDancers } from "./dancers";
import { NamedRoyaltyShare, RoyaltyCreator } from "./types";

type BasicRoyaltySplitInput = {
  owner: string;
  leadDancer: string;
  followDancer: string;
  ownerShare?: number;
  leadShare?: number;
  followShare?: number;
};

type DancerRoyaltySplitInput = {
  owner: string;
  ownerShare?: number;
  dancers: NamedRoyaltyShare[];
  additionalCreators?: RoyaltyCreator[];
  dancersFilePath?: string;
};

function normalizeCreators(creators: RoyaltyCreator[]): RoyaltyCreator[] {
  const shareByAddress = new Map<string, number>();

  for (const creator of creators) {
    const address = creator.address.trim();

    if (!address) {
      throw new Error("Royalty creator address cannot be empty.");
    }

    if (!Number.isInteger(creator.share) || creator.share < 0 || creator.share > 100) {
      throw new Error(`Invalid royalty share ${creator.share} for ${address}.`);
    }

    shareByAddress.set(address, (shareByAddress.get(address) || 0) + creator.share);
  }

  const normalized = [...shareByAddress.entries()].map(([address, share]) => ({
    address,
    share,
  }));

  const totalShare = normalized.reduce((sum, creator) => sum + creator.share, 0);

  if (totalShare !== 100) {
    throw new Error(`Royalty shares must total 100. Received ${totalShare}.`);
  }

  return normalized;
}

export function buildRoyaltySplits({
  owner,
  leadDancer,
  followDancer,
  ownerShare = 30,
  leadShare = 35,
  followShare = 35,
}: BasicRoyaltySplitInput): RoyaltyCreator[] {
  return normalizeCreators([
    { address: owner, share: ownerShare },
    { address: leadDancer, share: leadShare },
    { address: followDancer, share: followShare },
  ]);
}

export function buildDancerRoyaltySplits({
  owner,
  ownerShare = 30,
  dancers,
  additionalCreators = [],
  dancersFilePath,
}: DancerRoyaltySplitInput): RoyaltyCreator[] {
  if (dancers.length === 0) {
    throw new Error("At least one dancer royalty recipient is required.");
  }

  const resolvedDancers = findDancers(
    dancers.map((dancer) => dancer.name),
    dancersFilePath
  );

  const dancerCreators = resolvedDancers.map((dancer, index) => ({
    address: dancer.wallet,
    share: dancers[index].share,
  }));

  return normalizeCreators([
    { address: owner, share: ownerShare },
    ...dancerCreators,
    ...additionalCreators,
  ]);
}
