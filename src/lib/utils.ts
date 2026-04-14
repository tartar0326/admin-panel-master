/**
 * 마켓 태그 생성 함수
 * - 소문자 변환
 * - 특수문자 제거
 * - 공백을 하이픈으로 변환
 * - 최대 50자 제한
 * - 타임스탬프 추가로 중복 방지
 */
export function generateMarketTag(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .substring(0, 50) +
    "-" +
    Date.now()
  );
}

/**
 * 날짜 포맷 함수
 */
export function formatDate(dateString: string | null | undefined): string {
  if (dateString == null || dateString === "") return "-";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * 날짜+시간 포맷 함수
 */
export function formatDateTime(dateString: string | null | undefined): string {
  if (dateString == null || dateString === "") return "-";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * 국가 코드를 이모지로 변환
 */
export function getCountryFlag(country: "KR" | "VN"): string {
  const flags = {
    KR: "🇰🇷",
    VN: "🇻🇳",
  };
  return flags[country] || "🌐";
}

/** 국가 코드 → 한글 라벨 (한국, 베트남) */
export function getCountryLabel(code: string): string {
  const labels: Record<string, string> = {
    KR: "한국",
    VN: "베트남",
  };
  return labels[code] ?? code;
}

/** 국가 코드 → 이모지+라벨 (🇰🇷 한국, 🇻🇳 베트남) */
export function getCountryDisplay(code: string): string {
  const flag = getCountryFlag(code as "KR" | "VN");
  const label = getCountryLabel(code);
  return label ? `${flag} ${label}` : code;
}

/** 국가 선택 옵션 (셀렉트용) */
export const COUNTRY_OPTIONS = [
  { value: "KR", label: "🇰🇷 한국" },
  { value: "VN", label: "🇻🇳 베트남" },
] as const;

/**
 * 상태 뱃지 스타일
 */
export function getStatusBadgeClass(status: "pending" | "approved" | "rejected"): string {
  const classes = {
    pending: "bg-yellow-50 text-yellow-700 border-yellow-200",
    approved: "bg-green-50 text-green-700 border-green-200",
    rejected: "bg-red-50 text-red-700 border-red-200",
  };
  return classes[status] || "bg-gray-50 text-gray-700 border-gray-200";
}

/**
 * 상태 텍스트
 */
export function getStatusText(status: "pending" | "approved" | "rejected"): string {
  const texts = {
    pending: "대기중",
    approved: "승인됨",
    rejected: "반려됨",
  };
  return texts[status] || status;
}

/**
 * 입점신청서 상태 표시 (DB 변경 없이 구분)
 * - status가 rejected이어도 rejectReason/reviewedBy가 없으면 사용자 작성 취소로 간주해 "작성 취소" 표시
 * - reject_reason / reviewed_by (snake_case) 도 허용
 */
export function getApplicationStatusDisplay(app: {
  status: string;
  rejectReason?: string | null;
  reviewedBy?: string | null;
  reject_reason?: string | null;
  reviewed_by?: string | null;
}): { text: string; badgeClass: string } {
  const status = app.status;
  const rejectReason = app.rejectReason ?? app.reject_reason ?? null;
  const reviewedBy = app.reviewedBy ?? app.reviewed_by ?? null;
  if (status === "rejected" && !rejectReason && !reviewedBy) {
    return { text: "작성 취소", badgeClass: "bg-gray-50 text-gray-700 border-gray-200" };
  }
  if (status === "pending" || status === "approved" || status === "rejected") {
    return {
      text: getStatusText(status),
      badgeClass: getStatusBadgeClass(status),
    };
  }
  const fallback: Record<string, string> = {
    writing: "작성 중",
    "'writing": "작성 중",
    cancelled: "작성 취소",
    withdrawn: "작성 취소",
  };
  return {
    text: fallback[status] || status,
    badgeClass: "bg-gray-50 text-gray-700 border-gray-200",
  };
}

/**
 * 주소 객체를 문자열로 포맷
 */
export function formatAddress(address: any): string {
  // null 또는 undefined 체크
  if (!address) return "-";

  // 이미 문자열인 경우
  if (typeof address === "string") {
    // 빈 문자열 체크
    if (!address.trim()) return "-";

    // JSON 문자열인지 확인하고 파싱 시도
    if (address.startsWith("{") || address.startsWith("[")) {
      try {
        const parsed = JSON.parse(address);
        return formatAddress(parsed); // 재귀 호출
      } catch {
        return address; // 파싱 실패하면 원본 반환
      }
    }

    return address;
  }

  // 객체인 경우
  if (typeof address === "object" && address !== null) {
    const parts = [];

    // 다양한 필드명 지원 (snake_case, camelCase)
    const addr = address.address || address.addr || address.street || "";
    const detailedAddr =
      address.detailed_address ||
      address.detailedAddress ||
      address.detail ||
      address.address_detail ||
      "";
    const zipCode =
      address.zip_code || address.zipCode || address.postal_code || address.postalCode || "";
    const city = address.city || "";
    const state = address.state || address.province || "";
    const country = address.country || "";

    // 주소 조합
    if (addr) parts.push(addr);
    if (detailedAddr) parts.push(detailedAddr);
    if (city) parts.push(city);
    if (state) parts.push(state);
    if (zipCode) parts.push(`(${zipCode})`);
    if (country) parts.push(country);

    // 조합된 주소가 있으면 반환
    if (parts.length > 0) {
      return parts.join(" ");
    }

    // 아무것도 없으면 객체의 모든 값을 공백으로 연결
    const values = Object.values(address).filter((v) => v && typeof v === "string" && v.trim());
    if (values.length > 0) {
      return values.join(" ");
    }
  }

  return "-";
}

/**
 * 한국 은행 코드 매핑
 */
const KOREAN_BANKS: Record<string, string> = {
  "004": "KB국민은행",
  "003": "IBK기업은행",
  "011": "NH농협은행",
  "020": "우리은행",
  "088": "신한은행",
  "081": "하나은행",
  "023": "SC제일은행",
  "027": "한국씨티은행",
  "031": "대구은행",
  "032": "부산은행",
  "034": "광주은행",
  "035": "제주은행",
  "037": "전북은행",
  "039": "경남은행",
  "045": "새마을금고",
  "048": "신협",
  "050": "상호저축은행",
  "071": "우체국",
  "089": "케이뱅크",
  "090": "카카오뱅크",
  "092": "토스뱅크",
};

/**
 * 베트남 은행 코드 매핑
 */
const VIETNAMESE_BANKS: Record<string, string> = {
  VCB: "Vietcombank (Ngân hàng TMCP Ngoại Thương Việt Nam)",
  BIDV: "BIDV (Ngân hàng TMCP Đầu tư và Phát triển Việt Nam)",
  VTB: "Vietinbank (Ngân hàng TMCP Công Thương Việt Nam)",
  ACB: "ACB (Ngân hàng TMCP Á Châu)",
  TCB: "Techcombank (Ngân hàng TMCP Kỹ Thương Việt Nam)",
  MB: "MB Bank (Ngân hàng TMCP Quân Đội)",
  VPB: "VPBank (Ngân hàng TMCP Việt Nam Thịnh Vượng)",
  TPB: "TPBank (Ngân hàng TMCP Tiên Phong)",
  STB: "Sacombank (Ngân hàng TMCP Sài Gòn Thương Tín)",
  SHB: "SHB (Ngân hàng TMCP Sài Gòn - Hà Nội)",
  EIB: "Eximbank (Ngân hàng TMCP Xuất Nhập Khẩu Việt Nam)",
  MSB: "MSB (Ngân hàng TMCP Hàng Hải)",
  HDBank: "HDBank (Ngân hàng TMCP Phát triển TP.HCM)",
  OCB: "OCB (Ngân hàng TMCP Phương Đông)",
  NAB: "Nam A Bank (Ngân hàng TMCP Nam Á)",
  VAB: "VietA Bank (Ngân hàng TMCP Việt Á)",
  ABBank: "ABBank (Ngân hàng TMCP An Bình)",
  SeABank: "SeABank (Ngân hàng TMCP Đông Nam Á)",
  VIB: "VIB (Ngân hàng TMCP Quốc Tế)",
  LPB: "LienVietPostBank (Ngân hàng TMCP Bưu Điện Liên Việt)",
};

/**
 * 은행 코드를 은행명으로 변환
 * @param bankCode 은행 코드
 * @param country 국가 코드 (KR 또는 VN)
 * @returns 은행명 또는 원래 코드 (매핑되지 않은 경우)
 */
export function getBankName(bankCode: string | null | undefined, country: "KR" | "VN"): string {
  if (!bankCode || typeof bankCode !== "string") return "";

  if (country === "KR") {
    return KOREAN_BANKS[bankCode] || bankCode;
  } else if (country === "VN") {
    return VIETNAMESE_BANKS[bankCode.toUpperCase()] || bankCode;
  }

  return bankCode;
}
