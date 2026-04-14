export enum SellerGroup {
  FASHION = 'FASHION',
  BEAUTY = 'BEAUTY',
}

type MarketType = 'fashion_individual' | 'fashion_brand' | 'beauty_brand';

export function getSellerGroupFromMarketType(marketType: string): SellerGroup {
  if (marketType === 'beauty_brand') return SellerGroup.BEAUTY;
  return SellerGroup.FASHION;
}

export function isBeautyMarketType(marketType: string): boolean {
  return (marketType as MarketType) === 'beauty_brand';
}
