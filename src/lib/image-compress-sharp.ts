/**
 * 서버에서 raster 이미지 버퍼를 최대 바이트 이하로 맞춤 (sharp)
 * 용량 초과 시 WebP 우선(화질 대비 용량 유리) → 그래도 안 되면 JPEG 폴백 → 해상도 축소
 */
import sharp from 'sharp';
import { MAX_IMAGE_UPLOAD_BYTES, MAX_WEBP_ENCODE_SIDE } from '@/utils/image-upload-constants';

function isRasterImageMime(mime: string): boolean {
  if (!mime.startsWith('image/')) return false;
  if (mime === 'image/svg+xml') return false;
  return true;
}

/** 용량 맞추기용 WebP — effort 5~6이 용량·시간 균형에 적합 */
const WEBP_COMPRESS_EFFORT = 5;

function webpQualities(): number[] {
  const out: number[] = [];
  for (let q = 96; q >= 48; q -= 3) out.push(q);
  return out;
}

function jpegQualities(): number[] {
  const out: number[] = [];
  for (let q = 97; q >= 38; q -= 4) out.push(q);
  return out;
}

function jpegQualitiesDetail(): number[] {
  const out: number[] = [];
  for (let q = 98; q >= 78; q -= 2) out.push(q);
  return out;
}

export async function compressImageBufferToMaxBytes(
  input: Buffer,
  mimeType: string,
  maxBytes: number = MAX_IMAGE_UPLOAD_BYTES,
  options?: { preferWebp?: boolean; detailPreset?: boolean }
): Promise<{ buffer: Buffer; contentType: string; extension: string }> {
  if (input.length <= maxBytes) {
    return {
      buffer: input,
      contentType: mimeType || 'application/octet-stream',
      extension: guessExtension(mimeType),
    };
  }

  if (!isRasterImageMime(mimeType)) {
    throw new Error('이미지가 아니거나 압축할 수 없는 형식입니다.');
  }

  /** EXIF 회전을 먼저 고정한 뒤 메타를 읽어야 리사이즈 박스와 WebP 한도가 일치합니다. */
  const oriented = await sharp(input, { animated: false }).rotate().toBuffer();
  const meta = await sharp(oriented).metadata();
  /** 일반 업로드는 8192, 상세 합성은 더 긴 세로를 유지한 채 JPEG만으로 5MB를 맞춤 */
  const maxDim = options?.detailPreset ? 16384 : 8192;
  let width = Math.min(meta.width ?? maxDim, maxDim);
  let height = Math.min(meta.height ?? maxDim, maxDim);

  const preferWebp = options?.preferWebp !== false;
  const jpegQs = options?.detailPreset ? jpegQualitiesDetail() : jpegQualities();

  for (let attempt = 0; attempt < 28; attempt++) {
    const base = sharp(oriented)
      .resize({
        width,
        height,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .resize({
        width: MAX_WEBP_ENCODE_SIDE,
        height: MAX_WEBP_ENCODE_SIDE,
        fit: 'inside',
        withoutEnlargement: true,
      });

    if (preferWebp) {
      for (const q of webpQualities()) {
        let buf: Buffer;
        try {
          buf = await base
            .clone()
            .webp({
              quality: q,
              effort: WEBP_COMPRESS_EFFORT,
              smartSubsample: true,
            })
            .toBuffer();
        } catch {
          break;
        }
        if (buf.length <= maxBytes) {
          return {
            buffer: buf,
            contentType: 'image/webp',
            extension: 'webp',
          };
        }
      }
    }

    for (const q of jpegQs) {
      let buf: Buffer;
      try {
        buf = await base
          .clone()
          .jpeg({ quality: q, mozjpeg: true, chromaSubsampling: '4:4:4' })
          .toBuffer();
      } catch {
        break;
      }
      if (buf.length <= maxBytes) {
        return {
          buffer: buf,
          contentType: 'image/jpeg',
          extension: 'jpg',
        };
      }
    }

    width = Math.max(400, Math.round(width * 0.88));
    height = Math.max(400, Math.round(height * 0.88));
    if (width <= 400 && height <= 400) break;
  }

  throw new Error('이미지를 5MB 이하로 줄이지 못했습니다.');
}

/** WebP/JPEG 일반 압축이 모두 실패할 때 — WebP 미사용, 해상도만 단계적으로 낮춤 */
async function compressRasterToMaxBytesJpegOnly(
  input: Buffer,
  maxBytes: number,
  detailPreset?: boolean
): Promise<{ buffer: Buffer; contentType: string; extension: string }> {
  let side = detailPreset ? 4096 : 2048;
  const floorQ = detailPreset ? 82 : 72;
  for (let round = 0; round < 20; round++) {
    const buf = await sharp(input, { animated: false })
      .rotate()
      .resize(side, side, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: floorQ, mozjpeg: true, chromaSubsampling: '4:4:4' })
      .toBuffer();
    if (buf.length <= maxBytes) {
      return { buffer: buf, contentType: 'image/jpeg', extension: 'jpg' };
    }
    side = Math.max(320, Math.round(side * 0.82));
  }
  throw new Error('이미지를 5MB 이하로 줄이지 못했습니다.');
}

function guessExtension(mime: string): string {
  const m: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };
  return m[mime] || 'bin';
}

/**
 * 상세 이미지 전용: PNG 입력 → JPEG 우선, 필요 시 WebP 폴백.
 *
 * JPEG mozjpeg + 4:4:4 크로마가 패션·사진 고주파 텍스처에서 WebP보다 시각 품질이 높습니다.
 * 5MB 예산 내에서 최대한 높은 JPEG 품질을 유지하되, JPEG로 안 되면 WebP → 해상도 축소.
 */
export async function ensureDetailImageUnderMaxBytes(
  pngInput: Buffer,
  maxBytes: number
): Promise<{ buffer: Buffer; contentType: string; extension: string }> {
  // ── 1. JPEG 고품질 → 중품질 (q98→80, 세밀한 2 스텝) ──────────────────────
  const jpegQs = [98, 96, 94, 92, 90, 88, 86, 84, 82, 80];
  for (const q of jpegQs) {
    let buf: Buffer;
    try {
      buf = await sharp(pngInput)
        .jpeg({ quality: q, mozjpeg: true, chromaSubsampling: '4:4:4' })
        .toBuffer();
    } catch {
      break;
    }
    if (buf.length <= maxBytes) {
      return { buffer: buf, contentType: 'image/jpeg', extension: 'jpg' };
    }
  }

  // ── 2. WebP 폴백 (텍스트·그래픽 비중이 높아 JPEG가 비효율인 경우) ─────────
  const webpQs = [92, 88, 84, 80, 76, 72, 68, 64, 60];
  for (const q of webpQs) {
    let buf: Buffer;
    try {
      buf = await sharp(pngInput)
        .webp({ quality: q, effort: 4, smartSubsample: true })
        .toBuffer();
    } catch {
      break;
    }
    if (buf.length <= maxBytes) {
      return { buffer: buf, contentType: 'image/webp', extension: 'webp' };
    }
  }

  // ── 3. 해상도 축소 후 JPEG 재시도 (최후 수단) ─────────────────────────────
  const meta = await sharp(pngInput).metadata();
  let w = meta.width ?? 1400;
  for (let round = 0; round < 15; round++) {
    w = Math.max(600, Math.round(w * 0.88));
    let buf: Buffer;
    try {
      buf = await sharp(pngInput)
        .resize(w, null)
        .jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: '4:4:4' })
        .toBuffer();
    } catch {
      continue;
    }
    if (buf.length <= maxBytes) {
      return { buffer: buf, contentType: 'image/jpeg', extension: 'jpg' };
    }
  }
  throw new Error(`상세 이미지를 ${(maxBytes / 1024 / 1024).toFixed(0)}MB 이하로 줄이지 못했습니다.`);
}

/**
 * 버퍼가 이미 `maxBytes` 이하면 원본 유지, 초과 시 WebP 우선으로 축소
 */
export async function ensureImageBufferUnderMaxBytes(
  input: Buffer,
  mimeType: string,
  maxBytes: number = MAX_IMAGE_UPLOAD_BYTES,
  options?: { preferWebp?: boolean; detailPreset?: boolean }
): Promise<{ buffer: Buffer; contentType: string; extension: string }> {
  if (input.length <= maxBytes) {
    return {
      buffer: input,
      contentType: mimeType || 'application/octet-stream',
      extension: guessExtension(mimeType),
    };
  }
  try {
    return await compressImageBufferToMaxBytes(input, mimeType, maxBytes, options);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[ensureImageBufferUnderMaxBytes] 일반 압축 실패, JPEG-only 폴백:', msg);
    return compressRasterToMaxBytesJpegOnly(input, maxBytes, options?.detailPreset);
  }
}
