"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { normalizeRows } from "@/lib/normalize";
import { supabaseAdmin } from "@/lib/supabaseClient";
import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

/**
 * products-tmp 버킷에서 products 버킷으로 이미지 이동/복사
 */
async function moveImageFromTmpToProducts(
  imageUrl: string
): Promise<{ success: boolean; newUrl?: string; error?: string }> {
  try {
    // URL에서 파일 경로 추출
    // products-tmp 버킷 URL 형식: https://...supabase.co/storage/v1/object/public/products-tmp/...
    // 또는: https://...supabase.co/storage/v1/object/public/products-tmp/products-tmp/...

    if (!imageUrl || !imageUrl.includes("products-tmp")) {
      return { success: false, error: "products-tmp URL이 아닙니다." };
    }

    // URL에서 파일 경로 추출
    const urlParts = imageUrl.split("/products-tmp/");
    if (urlParts.length < 2) {
      return { success: false, error: "잘못된 이미지 URL 형식입니다." };
    }

    const filePath = urlParts[1].split("?")[0]; // 쿼리 파라미터 제거

    // products-tmp에서 파일 다운로드
    const { data: downloadData, error: downloadError } = await supabaseAdmin.storage
      .from("products-tmp")
      .download(filePath);

    if (downloadError || !downloadData) {
      console.error("이미지 다운로드 오류:", downloadError);
      return {
        success: false,
        error: `이미지 다운로드 실패: ${downloadError?.message || "파일을 찾을 수 없습니다."}`,
      };
    }

    // ArrayBuffer로 변환
    const arrayBuffer = await downloadData.arrayBuffer();

    // products 버킷에 업로드
    const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
      .from("products")
      .upload(filePath, arrayBuffer, {
        contentType: downloadData.type || "image/jpeg",
        upsert: true, // 이미 있으면 덮어쓰기
      });

    if (uploadError) {
      console.error("이미지 업로드 오류:", uploadError);
      return { success: false, error: `이미지 업로드 실패: ${uploadError.message}` };
    }

    // 새로운 공개 URL 가져오기
    const { data: urlData } = supabaseAdmin.storage.from("products").getPublicUrl(filePath);

    // products-tmp에서 원본 파일 삭제 (선택사항 - 이동하려면 삭제, 복사하려면 주석 처리)
    // await supabaseAdmin.storage.from("products-tmp").remove([filePath]);

    return { success: true, newUrl: urlData.publicUrl };
  } catch (error: any) {
    console.error("이미지 이동 오류:", error);
    return { success: false, error: error.message || "이미지 이동에 실패했습니다." };
  }
}

/**
 * 상품 이미지 URL에서 products-tmp 경로를 products로 변경
 */
function updateImageUrl(imageUrl: string): string {
  if (!imageUrl) return imageUrl;
  return imageUrl.replace("/products-tmp/", "/products/");
}

/**
 * 상품의 이미지 배열 처리
 */
async function processProductImages(product: any): Promise<{
  success: boolean;
  updatedImages?: any;
  error?: string;
  movedCount?: number;
}> {
  try {
    let images = product.images || product.image_urls || [];

    // 문자열인 경우 JSON 파싱 시도
    if (typeof images === "string") {
      try {
        images = JSON.parse(images);
      } catch {
        // 파싱 실패 시 빈 배열
        images = [];
      }
    }

    // 배열이 아니면 빈 배열
    if (!Array.isArray(images)) {
      images = [];
    }

    if (images.length === 0) {
      return { success: true, updatedImages: [], movedCount: 0 };
    }

    const updatedImages: any[] = [];
    let movedCount = 0;

    for (const image of images) {
      let imageUrl = "";

      // 이미지가 객체인 경우
      if (typeof image === "object" && image !== null) {
        imageUrl = image.url || image.src || image.path || "";
      } else if (typeof image === "string") {
        imageUrl = image;
      }

      // products-tmp URL인 경우에만 이동
      if (imageUrl && imageUrl.includes("products-tmp")) {
        const moveResult = await moveImageFromTmpToProducts(imageUrl);

        if (moveResult.success && moveResult.newUrl) {
          // 새로운 URL로 업데이트
          if (typeof image === "object") {
            updatedImages.push({
              ...image,
              url: moveResult.newUrl,
              src: moveResult.newUrl,
              path: moveResult.newUrl,
            });
          } else {
            updatedImages.push(moveResult.newUrl);
          }
          movedCount++;
        } else {
          // 실패한 경우 원본 유지
          updatedImages.push(image);
          console.error(`이미지 이동 실패 (${imageUrl}):`, moveResult.error);
        }
      } else {
        // products-tmp가 아닌 경우 그대로 유지
        updatedImages.push(image);
      }
    }

    return { success: true, updatedImages, movedCount };
  } catch (error: any) {
    console.error("상품 이미지 처리 오류:", error);
    return { success: false, error: error.message };
  }
}

/**
 * 단일 상품 이미지 갱신
 */
export async function updateProductImages(productId: string): Promise<{
  success: boolean;
  movedCount?: number;
  error?: string;
}> {
  await requirePermission("products", "update");
  try {
    // 상품 정보 조회
    const productResult = await db.execute(sql`
      SELECT id, images, image_urls, image_url, thumbnail_url
      FROM products
      WHERE id = ${productId}::uuid
    `);

    const productRows = normalizeRows<Record<string, unknown>>(productResult);
    const product = productRows[0] as Record<string, unknown> | undefined;

    if (!product) {
      return { success: false, error: "상품을 찾을 수 없습니다." };
    }

    // 이미지 처리
    const imageResult = await processProductImages(product);

    if (!imageResult.success) {
      return { success: false, error: imageResult.error || "이미지 처리에 실패했습니다." };
    }

    // DB 업데이트
    const updateData: any = {};

    if (imageResult.updatedImages !== undefined) {
      // images 필드가 있는 경우 (JSONB로 저장)
      updateData.images = imageResult.updatedImages;
    }

    // image_urls도 업데이트
    if (imageResult.updatedImages !== undefined) {
      updateData.image_urls = imageResult.updatedImages;
    }

    // 단일 이미지 URL도 확인 및 업데이트
    const imageUrl = product.image_url as string | undefined;
    if (imageUrl && imageUrl.includes("products-tmp")) {
      const moveResult = await moveImageFromTmpToProducts(imageUrl);
      if (moveResult.success && moveResult.newUrl) {
        updateData.image_url = moveResult.newUrl;
      }
    }

    const thumbnailUrl = product.thumbnail_url as string | undefined;
    if (thumbnailUrl && thumbnailUrl.includes("products-tmp")) {
      const moveResult = await moveImageFromTmpToProducts(thumbnailUrl);
      if (moveResult.success && moveResult.newUrl) {
        updateData.thumbnail_url = moveResult.newUrl;
      }
    }

    // 업데이트할 데이터가 있는 경우에만 DB 업데이트
    if (Object.keys(updateData).length > 0) {
      // 각 필드를 개별적으로 업데이트 (더 안전한 방법)
      if (updateData.images !== undefined) {
        await db.execute(sql`
          UPDATE products
          SET images = ${JSON.stringify(updateData.images)}::jsonb, updated_at = NOW()
          WHERE id = ${productId}::uuid
        `);
      }
      if (updateData.image_urls !== undefined) {
        await db.execute(sql`
          UPDATE products
          SET image_urls = ${JSON.stringify(updateData.image_urls)}::jsonb, updated_at = NOW()
          WHERE id = ${productId}::uuid
        `);
      }
      if (updateData.image_url !== undefined) {
        await db.execute(sql`
          UPDATE products
          SET image_url = ${updateData.image_url}::text, updated_at = NOW()
          WHERE id = ${productId}::uuid
        `);
      }
      if (updateData.thumbnail_url !== undefined) {
        await db.execute(sql`
          UPDATE products
          SET thumbnail_url = ${updateData.thumbnail_url}::text, updated_at = NOW()
          WHERE id = ${productId}::uuid
        `);
      }
    }

    revalidatePath("/admin/products");
    return { success: true, movedCount: imageResult.movedCount || 0 };
  } catch (error: any) {
    console.error("상품 이미지 갱신 오류:", error);
    return { success: false, error: error.message || "상품 이미지 갱신에 실패했습니다." };
  }
}

/**
 * 모든 상품 이미지 갱신 (배치 처리)
 */
export async function updateAllProductImages(): Promise<{
  success: boolean;
  total: number;
  completed: number;
  failed: number;
  results: Array<{
    productId: string;
    productName: string;
    success: boolean;
    movedCount?: number;
    error?: string;
  }>;
}> {
  await requirePermission("products", "update");
  try {
    // 모든 상품 조회
    const productsResult = await db.execute(sql`
      SELECT id, display_name as name, images, image_urls, image_url, thumbnail_url
      FROM products
      ORDER BY created_at DESC
    `);

    const products = normalizeRows<{ id: string; name?: string }>(productsResult);

    const results: Array<{
      productId: string;
      productName: string;
      success: boolean;
      movedCount?: number;
      error?: string;
    }> = [];

    let completed = 0;
    let failed = 0;

    // 순차적으로 처리
    for (const product of products) {
      try {
        const result = await updateProductImages(product.id);

        if (result.success) {
          completed++;
          results.push({
            productId: product.id,
            productName: product.name || "상품명 없음",
            success: true,
            movedCount: result.movedCount || 0,
          });
        } else {
          failed++;
          results.push({
            productId: product.id,
            productName: product.name || "상품명 없음",
            success: false,
            error: result.error || "알 수 없는 오류",
          });
        }
      } catch (error: any) {
        failed++;
        results.push({
          productId: product.id,
          productName: product.name || "상품명 없음",
          success: false,
          error: error.message || "처리 중 오류 발생",
        });
      }
    }

    revalidatePath("/admin/products");
    return {
      success: true,
      total: products.length,
      completed,
      failed,
      results,
    };
  } catch (error: any) {
    console.error("전체 상품 이미지 갱신 오류:", error);
    return {
      success: false,
      total: 0,
      completed: 0,
      failed: 0,
      results: [],
    };
  }
}

/**
 * 실패한 상품들만 재시도
 */
export async function retryFailedProductImages(failedProductIds: string[]): Promise<{
  success: boolean;
  total: number;
  completed: number;
  failed: number;
  results: Array<{
    productId: string;
    productName: string;
    success: boolean;
    movedCount?: number;
    error?: string;
  }>;
}> {
  await requirePermission("products", "update");
  try {
    const results: Array<{
      productId: string;
      productName: string;
      success: boolean;
      movedCount?: number;
      error?: string;
    }> = [];

    let completed = 0;
    let failed = 0;

    // 실패한 상품들만 순차적으로 재시도
    for (const productId of failedProductIds) {
      try {
        const result = await updateProductImages(productId);

        if (result.success) {
          completed++;
          results.push({
            productId,
            productName: "상품명 조회 필요",
            success: true,
            movedCount: result.movedCount || 0,
          });
        } else {
          failed++;
          results.push({
            productId,
            productName: "상품명 조회 필요",
            success: false,
            error: result.error || "알 수 없는 오류",
          });
        }
      } catch (error: any) {
        failed++;
        results.push({
          productId,
          productName: "상품명 조회 필요",
          success: false,
          error: error.message || "처리 중 오류 발생",
        });
      }
    }

    revalidatePath("/admin/products");
    return {
      success: true,
      total: failedProductIds.length,
      completed,
      failed,
      results,
    };
  } catch (error: any) {
    console.error("실패한 상품 이미지 재시도 오류:", error);
    return {
      success: false,
      total: 0,
      completed: 0,
      failed: 0,
      results: [],
    };
  }
}
