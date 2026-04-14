/**
 * 한국어 패션/의류 옵션값 → 베트남어 정적 매핑
 *
 * 우선순위: 정적 매핑 → AI 번역 폴백 (clone-options.utils.ts 참고)
 */

// ─── 색상 매핑 ────────────────────────────────────────────────────────────────
export const colorMap: Record<string, string> = {
  // 무채색
  블랙: 'Đen', 검정: 'Đen', '블랙(검정)': 'Đen',
  화이트: 'Trắng', 흰색: 'Trắng', 아이보리: 'Kem', 크림: 'Kem', 오프화이트: 'Trắng ngà',
  그레이: 'Xám', 회색: 'Xám', 라이트그레이: 'Xám nhạt', 다크그레이: 'Xám đậm', 멜란지그레이: 'Xám melange',
  // 유채색
  레드: 'Đỏ', 빨강: 'Đỏ', 와인: 'Đỏ rượu', 버건디: 'Đỏ đô', 다크레드: 'Đỏ đậm',
  핑크: 'Hồng', 라이트핑크: 'Hồng nhạt', 딥핑크: 'Hồng đậm', 코랄: 'San hô', 살구: 'Màu mơ',
  오렌지: 'Cam', 번트오렌지: 'Cam đất',
  옐로우: 'Vàng', 노랑: 'Vàng', 머스타드: 'Vàng mù tạt', 레몬: 'Vàng chanh',
  그린: 'Xanh lá', 초록: 'Xanh lá', 카키: 'Xanh rêu', 올리브: 'Xanh ô liu', 민트: 'Xanh bạc hà',
  다크그린: 'Xanh lá đậm', 포레스트그린: 'Xanh rừng',
  블루: 'Xanh dương', 파랑: 'Xanh dương', 네이비: 'Xanh navy', 스카이블루: 'Xanh trời',
  코발트: 'Xanh coban', 딥블루: 'Xanh đậm', 인디고: 'Chàm',
  퍼플: 'Tím', 보라: 'Tím', 라벤더: 'Tím lavender', 라일락: 'Tím nhạt',
  브라운: 'Nâu', 카멜: 'Nâu lạc đà', 커피: 'Nâu cà phê', 초코: 'Nâu socola',
  베이지: 'Be', 샌드: 'Màu cát', 누드: 'Nude',
  // 복합/특수
  멀티: 'Nhiều màu', 혼합: 'Nhiều màu', 믹스: 'Mix',
  데님: 'Denim', 청: 'Denim',
  스트라이프: 'Kẻ sọc', 체크: 'Kẻ ô',
  플로럴: 'Hoa văn', 패턴: 'Họa tiết',
};

// ─── 사이즈 매핑 ──────────────────────────────────────────────────────────────
export const sizeMap: Record<string, string> = {
  // 영문 표준
  XS: 'XS', S: 'S', M: 'M', L: 'L', XL: 'XL', XXL: 'XXL', XXXL: 'XXXL', '2XL': '2XL', '3XL': '3XL',
  // 프리 사이즈
  FREE: 'FREE', 'FREE SIZE': 'SIZE TỰ DO', 프리: 'FREE', 프리사이즈: 'Size tự do',
  FF: 'FF', 'F(FREE)': 'FREE',
  ONE: 'ONE', ONESIZE: 'ONE SIZE',
  // 숫자 사이즈
  '44': '44', '55': '55', '66': '66', '77': '77', '88': '88', '99': '99',
  '44(XS)': 'XS(44)', '55(S)': 'S(55)', '66(M)': 'M(66)', '77(L)': 'L(77)', '88(XL)': 'XL(88)',
  // 신발
  '220': '220', '225': '225', '230': '230', '235': '235', '240': '240',
  '245': '245', '250': '250', '255': '255', '260': '260', '265': '265', '270': '270',
  // 기타 (슬래시 포함 키는 반드시 따옴표)
  'S/M': 'S/M',
  'M/L': 'M/L',
  'L/XL': 'L/XL',
};

// ─── 소재/혼용율 매핑 ─────────────────────────────────────────────────────────
export const materialMap: Record<string, string> = {
  // 일반 소재
  면: 'Cotton', 코튼: 'Cotton', 순면: 'Cotton 100%',
  폴리: 'Polyester', 폴리에스터: 'Polyester',
  나일론: 'Nylon',
  울: 'Wool', 울혼방: 'Pha len',
  아크릴: 'Acrylic',
  레이온: 'Rayon', 비스코스: 'Viscose',
  린넨: 'Linen', 마: 'Lanh',
  실크: 'Lụa', 새틴: 'Satin',
  스판: 'Spandex', 스판덱스: 'Spandex', 라이크라: 'Lycra',
  모달: 'Modal', 텐셀: 'Tencel', 리오셀: 'Lyocell',
  가죽: 'Da thật', 인조가죽: 'Da giả', 합성피혁: 'Da tổng hợp', PU: 'Da PU',
  데님: 'Denim', 청: 'Denim',
  니트: 'Len đan', 메쉬: 'Lưới',
  벨벳: 'Nhung', 코듀로이: 'Nhung kẻ',
  쉬폰: 'Voan', 오간자: 'Organza',
  // 혼방 패턴 (숫자 포함)
};

// ─── 옵션 타입 감지 ───────────────────────────────────────────────────────────
type OptionType = 'color' | 'size' | 'material';

export function detectOptionType(optionName: string): OptionType | null {
  const n = optionName.trim().toLowerCase();
  if (/색상|color|컬러|색/.test(n)) return 'color';
  if (/사이즈|size|크기|치수|신발|발사이즈/.test(n)) return 'size';
  if (/소재|재질|혼용율|material|fabric/.test(n)) return 'material';
  return null;
}

// ─── 통합 매핑 함수 ───────────────────────────────────────────────────────────
/**
 * 옵션 타입에 따라 KR 값을 VN으로 매핑합니다.
 * 매핑이 없으면 원문을 반환합니다 (AI 번역 폴백은 호출부에서 처리).
 */
export function mapOption(value: string, optionType: OptionType): string {
  const v = value.trim();
  switch (optionType) {
    case 'color':
      return colorMap[v] ?? colorMap[v.replace(/\s+/g, '')] ?? v;
    case 'size':
      return sizeMap[v] ?? sizeMap[v.toUpperCase()] ?? v;
    case 'material':
      return materialMap[v] ?? v;
    default:
      return v;
  }
}
