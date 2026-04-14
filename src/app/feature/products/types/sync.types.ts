export interface SyncVNFromKRResult {
  success: boolean;
  vnData?: {
    display_name: string;
    display_price: number;
    discount: number;
    exchangeRate: number;
    // 추가 필드
    nameKR: string;
    nameVN: string;
    material: string;
    countryOfOrigin: string;
    manufacturer: string;
    description: string; // 에디터 내용 (상품 설명)
    shippingCompany: string;
    marketAddressId: string;
    shippingDays: string;
    returnShippingFee: number;
    remoteAreaFee: number;
    // 옵션 데이터
    optionGroups: unknown;
    optionCombinations: unknown;
  };
  error?: string;
  message?: string;
}
