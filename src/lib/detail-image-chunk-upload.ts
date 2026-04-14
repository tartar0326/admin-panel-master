/**
 * 상세 래스터 청크 → WebP 우선, libwebp 한 변 한도 초과 시 JPEG.
 * 대량업로드·스크린샷 경로 공통.
 */
import sharp from "sharp";
import { supabaseAdmin } from "@/lib/supabaseClient";
import type { ImageDto } from "@drizzle/dto/image.dto";
import { MAX_DETAIL_CHUNK_HEIGHT } from "@/constants/detail-image-width";
import { MAX_WEBP_ENCODE_SIDE } from "@/utils/image-upload-constants";

export type DetailStitchTile = { data: Buffer; width: number; height: number };

export async function encodeRasterChunkToWebpOrJpeg(input: Buffer): Promise<{
  buffer: Buffer;
  contentType: string;
  extension: string;
  format: "webp" | "jpeg";
}> {
  const meta = await sharp(input).metadata();
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  const fitsWebp = w > 0 && h > 0 && w <= MAX_WEBP_ENCODE_SIDE && h <= MAX_WEBP_ENCODE_SIDE;
  if (fitsWebp) {
    try {
      const buffer = await sharp(input).webp({ quality: 85 }).toBuffer();
      return {
        buffer,
        contentType: "image/webp",
        extension: "webp",
        format: "webp",
      };
    } catch {
      // fall through to JPEG
    }
  }
  const buffer = await sharp(input)
    .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toBuffer();
  return {
    buffer,
    contentType: "image/jpeg",
    extension: "jpg",
    format: "jpeg",
  };
}

/** 한 타일이 캔버스 상한보다 크면 세로로 잘라 여러 타일로 분할 */
export async function splitTileVerticalIfNeeded(
  tile: DetailStitchTile,
  maxTileHeight: number
): Promise<DetailStitchTile[]> {
  if (tile.height <= maxTileHeight) return [tile];
  const parts: DetailStitchTile[] = [];
  for (let top = 0; top < tile.height; top += maxTileHeight) {
    const h = Math.min(maxTileHeight, tile.height - top);
    const data = await sharp(tile.data)
      .extract({ left: 0, top, width: tile.width, height: h })
      .png({ compressionLevel: 1 })
      .toBuffer();
    parts.push({ data, width: tile.width, height: h });
  }
  return parts;
}

/** 누적 높이 합이 maxCanvasHeight를 넘지 않도록 타일을 그룹화 */
export function groupTilesByMaxCanvasHeight(
  tiles: DetailStitchTile[],
  maxCanvasHeight: number
): DetailStitchTile[][] {
  const groups: DetailStitchTile[][] = [];
  let current: DetailStitchTile[] = [];
  let sum = 0;
  for (const t of tiles) {
    if (sum + t.height > maxCanvasHeight && current.length > 0) {
      groups.push(current);
      current = [t];
      sum = t.height;
    } else {
      current.push(t);
      sum += t.height;
    }
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

async function dimensionsFromBuffer(buf: Buffer): Promise<{ width: number; height: number }> {
  const m = await sharp(buf).metadata();
  return { width: m.width ?? 0, height: m.height ?? 0 };
}

/**
 * 폭 정규화된 PNG 한 장을 세로 MAX_DETAIL_CHUNK_HEIGHT 단위로 잘라 Storage 업로드.
 * @param startIndex — 파일명 `fileBasePrefix-{n}.ext` 의 시작 n (세그먼트 간 연속 번호)
 */
export async function uploadDetailChunksFromResizedPng(
  resizedPng: Buffer,
  productId: string,
  fileBasePrefix: string,
  altPrefix: string,
  startIndex: number
): Promise<{
  images: ImageDto[];
  chunkFormats: ("webp" | "jpeg")[];
  primaryFormat: "webp" | "jpeg";
}> {
  const meta = await sharp(resizedPng).metadata();
  const resizedH = meta.height ?? 0;
  const resizedW = meta.width ?? 0;
  if (resizedH <= 0 || resizedW <= 0) {
    return { images: [], chunkFormats: [], primaryFormat: "webp" };
  }

  const chunkCount = Math.ceil(resizedH / MAX_DETAIL_CHUNK_HEIGHT);
  const images: ImageDto[] = [];
  const chunkFormats: ("webp" | "jpeg")[] = [];

  for (let i = 0; i < chunkCount; i++) {
    const yOffset = i * MAX_DETAIL_CHUNK_HEIGHT;
    const chunkH = Math.min(MAX_DETAIL_CHUNK_HEIGHT, resizedH - yOffset);
    try {
      const chunkPng = await sharp(resizedPng)
        .extract({ left: 0, top: yOffset, width: resizedW, height: chunkH })
        .png({ compressionLevel: 1 })
        .toBuffer();

      const encoded = await encodeRasterChunkToWebpOrJpeg(chunkPng);
      const globalIdx = startIndex + i;
      const fileName = `${fileBasePrefix}-${globalIdx}.${encoded.extension}`;
      const filePath = `${productId}/${fileName}`;

      const { error } = await supabaseAdmin.storage.from("products").upload(filePath, encoded.buffer, {
        contentType: encoded.contentType,
        upsert: true,
      });

      if (error) {
        console.error(`[uploadDetailChunksFromResizedPng] 청크 ${globalIdx} 업로드 실패:`, error.message);
        continue;
      }

      const { data } = supabaseAdmin.storage.from("products").getPublicUrl(filePath);
      const { width, height } = await dimensionsFromBuffer(encoded.buffer);
      images.push({
        url: data.publicUrl,
        alt: `${altPrefix} ${globalIdx + 1}`,
        width,
        height,
      });
      chunkFormats.push(encoded.format);
    } catch (e: unknown) {
      console.error(`[uploadDetailChunksFromResizedPng] 청크 ${startIndex + i} 처리 실패:`, e);
    }
  }

  if (images.length !== chunkCount) {
    console.error(
      `[uploadDetailChunksFromResizedPng] 청크 불일치: 예상 ${chunkCount}개 업로드, 실제 성공 ${images.length}개 (productId=${productId}, prefix=${fileBasePrefix})`
    );
  }

  const primaryFormat = chunkFormats[0] ?? "webp";
  return { images, chunkFormats, primaryFormat };
}
