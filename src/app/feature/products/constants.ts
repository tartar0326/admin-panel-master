/**
 * 상품 목록 페이지 상수
 */

// 국가 옵션 (전체 제거, 한국/베트남만)
export const COUNTRY_OPTIONS = ['korea', 'vietnam'] as const;

// 상태 옵션
export const STATUS_OPTIONS = [
  { value: 'all', labelKey: 'list.filters.all' },
  { value: 'displayed', labelKey: 'list.filters.onSale' },
  { value: 'hidden', labelKey: 'list.filters.suspended' },
] as const;

// 기본 검색 값
export const DEFAULT_SEARCH_VALUES = {
  status: 'all',
  category: 'all',
  search: '',
  createdFrom: '',
  createdTo: '',
} as const;

// 페이지네이션 기본값
export const DEFAULT_PAGINATION = {
  currentPage: 1,
  itemsPerPage: 10,
} as const;

/**
 * 상품 등록 페이지 상수
 */

// 기본 폼 값
export const DEFAULT_FORM_VALUES = {
  // 기본 정보
  name: '',
  category: '',
  mainCategory: '',
  middleCategory: '',
  subCategory: '',
  brand: '',
  sku: '',
  saleStatus: 'on_sale',
  nationality: ['KR', 'VN'],
  displayChannel: ['app', 'web'],
  country: 'KR',
  currency: 'KRW',
  isSoldOut: false,

  // 가격 설정
  price: 0,
  discountEnabled: false,
  discountType: 'amount',
  discountRate: 0,
  discountAmount: 0,

  // 상품 옵션
  optionType: 'option_product',
  optionGroups: [],
  optionCombinations: [],

  // 상품 이미지
  mainImage: null,
  mainImagePreview: '',
  mainImageUrl: '',
  detailImages: [],
  detailImagePreviews: [],
  detailImageUrls: [],

  // 상품 상세 정보
  description: '',
  material: '',
  countryOfOrigin: '',
  manufacturer: '',
  warranty_options: '',

  // 배송 정보
  shippingType: 'free',
  shippingFee: 0,
  shippingCompany: 0,
  deliveryPeriod: '',
  remoteAreaFee: 0,

  // 교환/반품 정보
  exchangeReturnPeriod: '',
  returnShippingFee: 0,
  returnPolicy: '',
} as const;

// 국가 옵션
// export const COUNTRY_OPTIONS = [
//   { value: 'KR', label: '대한민국', currency: 'KRW' },
//   { value: 'VN', label: '베트남', currency: 'VND' },
// ] as const;

// 통화 옵션
export const CURRENCY_OPTIONS = [
  { value: 'KRW', label: '원 (₩)' },
  { value: 'VND', label: '동 (₫)' },
] as const;

// 판매 상태 옵션
export const SALE_STATUS_OPTIONS = [
  { value: 'on_sale', labelKey: 'saleStatus.onSale' },
  { value: 'suspended', labelKey: 'saleStatus.suspended' },
] as const;

// 배송 타입 옵션
export const SHIPPING_TYPE_OPTIONS = [
  { value: 'free', labelKey: 'shippingType.free' },
  { value: 'paid', labelKey: 'shippingType.paid' },
  { value: 'conditional_free', labelKey: 'shippingType.conditionalFree' },
] as const;

// 할인 타입 옵션
export const DISCOUNT_TYPE_OPTIONS = [
  { value: 'amount', labelKey: 'discountType.amount' },
  { value: 'rate', labelKey: 'discountType.rate' },
] as const;

// 옵션 타입
export const OPTION_TYPE_OPTIONS = [
  { value: 'single_product', labelKey: 'optionType.single' },
  { value: 'option_product', labelKey: 'optionType.option' },
] as const;

// 이미지 업로드 제한
export const IMAGE_UPLOAD_LIMITS = {
  maxSize: 10, // MB
  maxMainImages: 1,
  maxDetailImages: 10,
  acceptedFormats: 'image/png, image/jpeg, image/jpg',
} as const;

// 최대 배송 기간 (일)
export const MAX_DELIVERY_DAYS = 30;

// 기본 배송 예상 일수
export const DEFAULT_ESTIMATED_DAYS = 0;
