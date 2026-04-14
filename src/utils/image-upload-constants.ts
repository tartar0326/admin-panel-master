/** 상품·마켓 등 이미지 업로드 최종 바이트 상한 */
export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;

/** libwebp(VP8) — 한 변 초과 시 Sharp가 "Processed image is too large for the WebP format" 반환 */
export const MAX_WEBP_ENCODE_SIDE = 16383;

/** 브라우저에서 압축하기 전 원본 이미지 허용 상한 (메모리 보호) */
export const MAX_RAW_IMAGE_INPUT_BYTES = 50 * 1024 * 1024;
