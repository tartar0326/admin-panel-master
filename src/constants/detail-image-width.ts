/**
 * 상세 본문을 이미지로 합성·렌더할 때의 가로 기준(px).
 * 스티치·Puppeteer 스크린샷·에디터 렌더 API가 동일 값을 쓰도록 유지합니다.
 */
export const DETAIL_IMAGE_CONTENT_WIDTH_PX = 1400;

/**
 * 상세 합성 래스터 세로 상한(px).
 * `resizeDetailRasterToFixedWidth`에서 가로·세로 박스 안에 `fit: inside`로 맞춥니다.
 * (셀러 스펙: 단일 캔버스/리사이즈 박스 상한과 동일)
 */
export const DETAIL_IMAGE_MAX_HEIGHT_PX = 65535;

/** 상세 이미지 세로 청크 단위 — 초과 시 분할 업로드 */
export const MAX_DETAIL_CHUNK_HEIGHT = 4000;

/** 세로 타일 합성 시 한 캔버스 최대 높이 — 초과 시 세그먼트로 나눔 */
export const MAX_DETAIL_STITCH_CANVAS_HEIGHT = 65535;

/**
 * 상세 이미지 업로드 최대 바이트.
 * 앱 로딩 성능과 안정성을 위해 5MB로 제한합니다.
 */
export const DETAIL_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
