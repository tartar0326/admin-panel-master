'use server';

import { db } from '@/lib/db';
import { productDescriptions } from '@drizzle/schemas';
import { eq, sql } from 'drizzle-orm';
import { ProductFormData } from '@/app/feature/products/types/product.types';
import { sanitizeHTML } from '@/utils/sanitize-html';

/**
 * 관리자/트랜잭션 저장용 — 대량업로드와 동일 스키마:
 * { language, content, rendered_content?: { url, width, height, alt }[] }
 */
export function buildProductDescriptionDataPayload(
  productData: ProductFormData,
  languageCode: string = 'ko'
): Record<string, unknown> {
  const sanitizedDescription = productData.description ? sanitizeHTML(productData.description) : '';
  let content = sanitizedDescription.trim();
  if (content && !content.endsWith('<p></p>')) {
    content += '<p></p>';
  }
  const langUpper = languageCode.trim().slice(0, 2).toUpperCase();
  const out: Record<string, unknown> = {
    language: langUpper,
    content,
  };

  const chunks = productData.renderedDescriptionChunks;
  if (chunks && chunks.length > 0) {
    out.rendered_content = chunks.map((c, i) => {
      const idx = String(i + 1).padStart(3, '0');
      return {
        url: c.url,
        width: c.width ?? 0,
        height: c.height ?? 0,
        alt: `detail_${idx}`,
      };
    });
    return out;
  }

  if (productData.renderedDescriptionUrl) {
    out.rendered_content = [
      {
        url: productData.renderedDescriptionUrl,
        width: productData.renderedDescriptionWidth || 0,
        height: productData.renderedDescriptionHeight || 0,
        alt: 'detail_001',
      },
    ];
  }
  return out;
}

async function insertProductDescription(
  productData: ProductFormData,
  productId: string
): Promise<{
  descriptionId: string | null;
}> {
  const descriptionData = buildProductDescriptionDataPayload(productData, 'ko');

  const descIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
  const descIdRow = descIdResult[0] as { id: string | bigint } | undefined;
  if (!descIdRow) throw new Error('Description Snowflake ID 생성 실패');
  const descId = String(descIdRow.id);

  const result = await db
    .insert(productDescriptions)
    .values({
      id: descId,
      productId: productId,
      language: 'ko',
      descriptionData: descriptionData as Record<string, unknown>,
      matter: productData.material || '',
      manufacturingCompany: productData.manufacturer || '',
      manufacturingCountry: (productData.countryOfOrigin as 'KR' | 'VN') || 'KR',
      warrantyOptions: productData.warranty_options || '',
      meta: {},
    })
    .returning({ id: productDescriptions.id });

  return { descriptionId: result[0]?.id ? String(result[0].id) : null };
}

export async function updateProductDescription(
  productId: string,
  formData: ProductFormData,
  sellerId?: string,
  marketId?: string
) {
  try {
    if (formData.renderedDescriptionChunks?.length && sellerId && marketId) {
      const { copyImageToProduct } = await import('@/utils/editor-image-migration');
      for (let i = 0; i < formData.renderedDescriptionChunks.length; i++) {
        const c = formData.renderedDescriptionChunks[i];
        if (c.url?.includes('products-tmp')) {
          const filePath = c.url.split('/products-tmp/')[1]?.split('?')[0];
          if (filePath) {
            const newUrl = await copyImageToProduct(filePath, sellerId, true, marketId, productId);
            if (newUrl) {
              formData.renderedDescriptionChunks[i] = { ...c, url: newUrl };
            }
          }
        }
      }
    }

    if (
      formData.renderedDescriptionUrl &&
      formData.renderedDescriptionUrl.includes('products-tmp') &&
      sellerId &&
      marketId
    ) {
      console.log('📦 렌더링된 이미지 마이그레이션 시작 (업데이트)...');
      try {
        const { copyImageToProduct } = await import('@/utils/editor-image-migration');
        const filePath = formData.renderedDescriptionUrl.split('/products-tmp/')[1]?.split('?')[0];
        if (filePath) {
          const newUrl = await copyImageToProduct(filePath, sellerId, true, marketId, productId);
          if (newUrl) {
            formData.renderedDescriptionUrl = newUrl;
            console.log(`✅ 렌더링된 이미지 마이그레이션 완료: ${newUrl}`);
          } else {
            console.warn('⚠️ 렌더링된 이미지 마이그레이션 실패, 원본 URL 유지');
          }
        }
      } catch (error) {
        console.error('🚨 렌더링된 이미지 마이그레이션 실패:', error);
      }
    }

    await db.delete(productDescriptions).where(eq(productDescriptions.productId, productId));
    await insertProductDescription(formData, productId);
  } catch (error) {
    console.error('🚨 Update Product Description Failed', error);
  }
}
