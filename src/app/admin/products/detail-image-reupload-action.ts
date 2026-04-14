"use server";

import sharp from "sharp";
import { db } from "@/lib/db";
import { supabaseAdmin } from "@/lib/supabaseClient";
import { requirePermission } from "@/lib/auth";
import { sql } from "drizzle-orm";
import { normalizeRows } from "@/lib/normalize";
import { resizeDetailRasterToFixedWidth } from "@/lib/detail-image-raster";
import { uploadDetailChunksFromResizedPng } from "@/lib/detail-image-chunk-upload";

export type ReuploadResult = {
  productId: string;
  success: boolean;
  chunkCount?: number;
  error?: string;
};

function parseImgSrcs(html: string): string[] {
  const urls: string[] = [];
  const regex = /<img[^>]+src="([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    urls.push(match[1]);
  }
  return urls;
}

function extractStoragePath(url: string, bucket: string): string | null {
  const marker = `/object/public/${bucket}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return url.slice(idx + marker.length).split("?")[0];
}

async function downloadImageBuffer(url: string): Promise<Buffer | null> {
  // products 버킷에서 먼저 시도
  const productsPath = extractStoragePath(url, "products");
  if (productsPath) {
    const { data, error } = await supabaseAdmin.storage.from("products").download(productsPath);
    if (!error && data) {
      return Buffer.from(await data.arrayBuffer());
    }
  }

  // product-images 버킷도 시도
  const piPath = extractStoragePath(url, "product-images");
  if (piPath) {
    const { data, error } = await supabaseAdmin.storage.from("product-images").download(piPath);
    if (!error && data) {
      return Buffer.from(await data.arrayBuffer());
    }
  }

  // 폴백: 직접 fetch
  try {
    const res = await fetch(url);
    if (res.ok) {
      return Buffer.from(await res.arrayBuffer());
    }
  } catch {
    // ignore
  }

  return null;
}

async function stitchImagesVertically(buffers: Buffer[]): Promise<Buffer> {
  if (buffers.length === 1) {
    return sharp(buffers[0]).png({ compressionLevel: 1 }).toBuffer();
  }

  const metas = await Promise.all(buffers.map((buf) => sharp(buf).metadata()));
  const maxWidth = Math.max(...metas.map((m) => m.width ?? 0));
  const totalHeight = metas.reduce((sum, m) => sum + (m.height ?? 0), 0);

  const composites: sharp.OverlayOptions[] = [];
  let yOffset = 0;
  for (let i = 0; i < buffers.length; i++) {
    composites.push({ input: buffers[i], top: yOffset, left: 0 });
    yOffset += metas[i].height ?? 0;
  }

  return sharp({
    create: {
      width: maxWidth,
      height: totalHeight,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite(composites)
    .png({ compressionLevel: 1 })
    .toBuffer();
}

async function reuploadSingleProduct(productId: string): Promise<ReuploadResult> {
  try {
    // 1. description_data 조회
    const rows = normalizeRows<{ description_data: unknown }>(
      await db.execute(sql`
        SELECT description_data
        FROM product_descriptions
        WHERE product_id = ${BigInt(productId)}
        LIMIT 1
      `)
    );

    const descriptionData = rows[0]?.description_data as Record<string, unknown> | undefined;
    if (!descriptionData) {
      return { productId, success: false, error: "상품 설명을 찾을 수 없습니다." };
    }

    const content = descriptionData.content as string | undefined;
    if (!content?.trim()) {
      return { productId, success: false, error: "content HTML이 비어있습니다." };
    }

    // 2. img src 파싱
    const imgUrls = parseImgSrcs(content);
    if (imgUrls.length === 0) {
      return { productId, success: false, error: "content에 이미지가 없습니다." };
    }

    // 3. 이미지 다운로드
    const buffers: Buffer[] = [];
    for (const url of imgUrls) {
      const buf = await downloadImageBuffer(url);
      if (buf) {
        buffers.push(buf);
      } else {
        console.warn(`[reuploadDetailImages] 이미지 다운로드 실패: ${url}`);
      }
    }

    if (buffers.length === 0) {
      return { productId, success: false, error: "다운로드 가능한 이미지가 없습니다." };
    }

    // 4. 수직 합성
    const stitched = await stitchImagesVertically(buffers);

    // 5. 1400px 리사이즈
    const resized = await resizeDetailRasterToFixedWidth(stitched);

    // 6. 4000px 청크 분할 업로드
    const filePrefix = `detail-reupload-${Date.now()}`;
    const { images } = await uploadDetailChunksFromResizedPng(resized, productId, filePrefix, "detail", 0);

    if (images.length === 0) {
      return { productId, success: false, error: "청크 업로드 실패" };
    }

    // 7. DB 업데이트
    const newRenderedContent = images.map((img, i) => ({
      url: img.url,
      width: img.width,
      height: img.height,
      alt: `detail_${String(i + 1).padStart(3, "0")}`,
    }));

    await db.execute(sql`
      UPDATE product_descriptions
      SET description_data = jsonb_set(
        description_data::jsonb,
        '{rendered_content}',
        ${JSON.stringify(newRenderedContent)}::jsonb
      )
      WHERE product_id = ${BigInt(productId)}
    `);

    return { productId, success: true, chunkCount: images.length };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[reuploadDetailImages] productId=${productId} 오류:`, msg);
    return { productId, success: false, error: msg };
  }
}

export async function reuploadDetailImages(productIds: string[]): Promise<ReuploadResult[]> {
  await requirePermission("products", "update");

  const results: ReuploadResult[] = [];
  for (const productId of productIds) {
    const result = await reuploadSingleProduct(productId);
    results.push(result);
  }
  return results;
}
