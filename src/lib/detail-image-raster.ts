/**
 * 상세 본문 긴 이미지(합성·스크린샷) — 가로·세로 상한 박스 안에 맞춤.
 *
 * **출력은 항상 PNG(무손실)** 입니다.
 * JPEG 입력을 받아도 리사이즈 후 PNG로 내보내, 이후 최종 인코딩이 한 번만 JPEG 손실 압축을
 * 적용할 수 있게 합니다. (중간 단계에서 JPEG→JPEG 재인코딩 방지)
 */
import sharp from 'sharp';
import {
  DETAIL_IMAGE_CONTENT_WIDTH_PX,
  DETAIL_IMAGE_MAX_HEIGHT_PX,
} from '@/constants/detail-image-width';

export async function resizeDetailRasterToFixedWidth(input: Buffer): Promise<Buffer> {
  const m = await sharp(input).metadata();
  const w = m.width ?? 0;
  const h = m.height ?? 0;
  if (!w || !h) return input;

  const alreadyFits =
    w === DETAIL_IMAGE_CONTENT_WIDTH_PX && h <= DETAIL_IMAGE_MAX_HEIGHT_PX;

  if (alreadyFits && m.format === 'png') {
    return input;
  }

  // 상세 이미지는 항상 표준 1400px 폭에 맞춰야 프런트엔드에서 일관되게 표시됨.
  // withoutEnlargement: false 로 소스가 작아도 1400px로 확대.
  const pipeline = alreadyFits
    ? sharp(input)
    : sharp(input).resize({
        width: DETAIL_IMAGE_CONTENT_WIDTH_PX,
        height: DETAIL_IMAGE_MAX_HEIGHT_PX,
        fit: 'inside',
        withoutEnlargement: false,
        kernel: 'lanczos3',
      });

  /** compressionLevel 1 = 최소 압축, 최대 속도 (무손실이므로 화질 무관) */
  return pipeline.png({ compressionLevel: 1 }).toBuffer();
}
