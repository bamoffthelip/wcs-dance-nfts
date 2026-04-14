export type MetadataAttributeValue = string | number | boolean;

export type MetadataAttribute = {
  trait_type: string;
  value: MetadataAttributeValue;
};

export type RoyaltyCreator = {
  address: string;
  share: number;
};

export type NamedRoyaltyShare = {
  name: string;
  share: number;
};