// 셀러 정보 타입
export interface Seller {
  id: string;
  email: string;
  real_name: string;
  phoneNumber: string;
  country: "KR" | "VN";
  status: "pending" | "approved" | "rejected";
  verification_status: "unverified" | "verified";
  createdAt: string;
  updatedAt: string;
}

// 입점 신청서 타입 (확장)
export interface MarketVerificationRequest {
  id: string;
  status: "pending" | "approved" | "rejected";
  requestedBy: string;
  country: "KR" | "VN";

  // 셀러 개인 정보
  sellerRealname: string;
  sellerEmail: string;
  sellerPhone: string;

  // 사업자 정보
  businessType: "individual" | "corporate";
  businessName: string;
  businessRepresentativeName: string;
  businessTaxCode: string;
  businessTaxType?: string;
  businessEcommerceCode?: string;
  businessAddress: string;
  businessEmail: string;
  businessPhone: string;

  // 마켓 정보
  marketName: string;
  marketTag?: string;
  marketStyles?: string[];
  marketTargetAge?: string[];
  marketInquiryEmail: string;
  marketInquiryPhone: string;
  sns: Record<string, string>;

  // 정산 정보
  settlementBank: string;
  settlementBankAccountHolder: string;
  settlementBankAccountNumber: string;

  // 배송 정보
  shippingCompanyId?: string;
  shippingFee?: number;
  shippingReturnFee?: number;

  // 첨부 파일
  files?: {
    business_license?: string;
    ecommerce_license?: string;
    [key: string]: string | undefined;
  };

  // 처리 정보
  rejectReason?: string;
  reviewedBy?: string;
  marketId?: string;
  createdAt: string;
  updatedAt: string;
}

// 마켓 타입
export interface Market {
  id: string;
  tag: string;
  country: "KR" | "VN";
  status: string;
  logo: Record<string, any>;
  banner: Record<string, any>;
  descriptions: {
    ko: string;
    en: string;
    vi: string;
  };
  enName: string;
  isActive: boolean;
  // 마켓 스타일 & 타겟 연령
  styles?: string[];
  target_age?: string[];
  // 배송 정보
  shippingCompanyId?: string;
  shippingFee?: number;
  shippingReturnFee?: number;
  // 첨부 파일
  files?: {
    business_license?: string;
    ecommerce_license?: string;
    [key: string]: string | undefined;
  };
  createdAt: string;
  updatedAt: string;
}

// 필터 타입
export interface ApplicationFilters {
  status?: "pending" | "approved" | "rejected" | "all";
  country?: "KR" | "VN" | "all";
  search?: string;
  sortBy?: "createdAtAsc" | "createdAtDesc";
  page?: number;
  pageSize?: number;
}
