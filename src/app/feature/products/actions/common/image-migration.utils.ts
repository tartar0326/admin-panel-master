'use server';

import { ImageDto as Image } from '@drizzle/dto/image.dto';
import { createClient } from '@/utils/supabase/server';
import { db } from '@/lib/db';
import { products, productDescriptions } from '@drizzle/schemas';
import { eq } from 'drizzle-orm';
import { ProductFormData } from '@/app/feature/products/types/product.types';
import { moveImagesToProductsBucket } from '@/app/feature/products/actions/storage.actions';

export async function handleProductImageMigration(
  productId: string,
  productData: ProductFormData,
  sellerId: string,
  marketId: string
) {
  try {
    const allImageUrls = [productData.mainImageUrl, ...productData.detailImageUrls].filter(Boolean) as string[];
    const tmpUrlsToMigrate = allImageUrls.filter((url) => url.includes('products-tmp'));

    if (tmpUrlsToMigrate.length === 0) {
      return null; // 마이그레이션할 새 이미지가 없습니다.
    }

    const migratedUrls = await moveImagesToProductsBucket(tmpUrlsToMigrate, productId, sellerId, marketId);

    const urlMap = new Map<string, string>();
    tmpUrlsToMigrate.forEach((tmpUrl, index) => {
      urlMap.set(tmpUrl, migratedUrls[index]);
    });

    const finalMainImageUrl = urlMap.get(productData.mainImageUrl) || productData.mainImageUrl;
    const finalDetailImageUrls = productData.detailImageUrls.map((url) => urlMap.get(url) || url);

    const updateData: {
      thumbnailImage?: Image | null;
      images?: Image[];
    } = {};

    if (finalMainImageUrl) {
      updateData.thumbnailImage = {
        url: finalMainImageUrl,
        width: 0,
        height: 0,
        alt: 'Product thumbnail',
      };
    }

    updateData.images = finalDetailImageUrls.map((url, index) => ({
      url,
      width: 0,
      height: 0,
      alt: `Product detail ${index + 1}`,
    }));

    return Object.keys(updateData).length > 0 ? updateData : null;
  } catch (error) {
    console.error('🚨 Image migration failed:', error);
    return null;
  }
}

export async function migrateProductImages(productIds: string[]) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: '인증되지 않은 사용자입니다.' };
  }

  const sellerId = user.id;
  let migratedCount = 0;
  let failedCount = 0;
  const results: { productId: string; status: 'success' | 'failed' | 'skipped'; message: string }[] = [];

  try {
    for (const productId of productIds) {
      try {
        const productData = await db
          .select({
            id: products.id,
            thumbnailImage: products.thumbnailImage,
            images: products.images,
            marketId: products.marketId,
          })
          .from(products)
          .where(eq(products.id, productId))
          .limit(1);

        if (!productData || productData.length === 0) {
          results.push({ productId, status: 'failed', message: '상품을 찾을 수 없습니다.' });
          failedCount++;
          continue;
        }

        const product = productData[0];
        const marketId = String(product.marketId);
        let hasUpdates = false;
        let updatedThumbnail = product.thumbnailImage;
        let updatedImages = product.images;

        const descriptionData = await db
          .select({
            id: productDescriptions.id,
            descriptionData: productDescriptions.descriptionData,
          })
          .from(productDescriptions)
          .where(eq(productDescriptions.productId, productId))
          .limit(1);

        const thumbnailUrl = (product.thumbnailImage as { url?: string })?.url;
        if (thumbnailUrl && thumbnailUrl.includes('products-tmp')) {
          console.log(`🔄 [${productId}] Migrating thumbnail image...`);
          const { copyImageToProduct } = await import('@/utils/editor-image-migration');
          const filePath = thumbnailUrl.split('/products-tmp/')[1]?.split('?')[0];
          if (filePath) {
            const newUrl = await copyImageToProduct(filePath, sellerId, true, marketId, productId);
            if (newUrl) {
              updatedThumbnail = { ...(product.thumbnailImage as object), url: newUrl };
              hasUpdates = true;
              console.log(`✅ [${productId}] Thumbnail migrated: ${newUrl}`);
            }
          }
        }

        if (Array.isArray(product.images) && product.images.length > 0) {
          const { copyImageToProduct } = await import('@/utils/editor-image-migration');
          const newImages = [];
          for (const img of product.images) {
            const imgUrl = (img as { url?: string })?.url;
            if (imgUrl && imgUrl.includes('products-tmp')) {
              console.log(`🔄 [${productId}] Migrating detail image...`);
              const filePath = imgUrl.split('/products-tmp/')[1]?.split('?')[0];
              if (filePath) {
                const newUrl = await copyImageToProduct(filePath, sellerId, true, marketId, productId);
                if (newUrl) {
                  newImages.push({ ...(img as object), url: newUrl });
                  hasUpdates = true;
                  console.log(`✅ [${productId}] Detail image migrated: ${newUrl}`);
                } else {
                  newImages.push(img);
                }
              } else {
                newImages.push(img);
              }
            } else {
              newImages.push(img);
            }
          }
          updatedImages = newImages;
        }

        if (hasUpdates) {
          await db
            .update(products)
            .set({
              thumbnailImage: updatedThumbnail,
              images: updatedImages,
              updatedAt: new Date().toISOString(),
            })
            .where(eq(products.id, productId));
        }

        if (descriptionData && descriptionData.length > 0) {
          const desc = descriptionData[0];
          const descData = desc.descriptionData as Record<string, unknown>;
          const rc = descData.rendered_content;
          const { copyImageToProduct } = await import('@/utils/editor-image-migration');

          if (Array.isArray(rc) && rc.length > 0) {
            let anyMigrated = false;
            const newChunks = [];
            for (const item of rc) {
              const row = item as Record<string, unknown>;
              const url = String(row.url ?? '');
              if (url.includes('products-tmp')) {
                console.log(`🔄 [${productId}] Migrating rendered description chunk...`);
                const filePath = url.split('/products-tmp/')[1]?.split('?')[0];
                if (filePath) {
                  const newUrl = await copyImageToProduct(filePath, sellerId, true, marketId, productId);
                  if (newUrl) {
                    newChunks.push({ ...row, url: newUrl });
                    anyMigrated = true;
                    console.log(`✅ [${productId}] Rendered chunk migrated: ${newUrl}`);
                    continue;
                  }
                }
              }
              newChunks.push(row);
            }
            if (anyMigrated) {
              await db
                .update(productDescriptions)
                .set({
                  descriptionData: { ...descData, rendered_content: newChunks } as Record<string, unknown>,
                  updatedAt: new Date().toISOString(),
                })
                .where(eq(productDescriptions.id, desc.id));
              hasUpdates = true;
            }
          } else if (
            rc &&
            typeof rc === 'object' &&
            !Array.isArray(rc) &&
            (rc as { url?: string }).url?.includes('products-tmp')
          ) {
            const renderedUrl = (rc as { url: string }).url;
            console.log(`🔄 [${productId}] Migrating rendered description image...`);
            const filePath = renderedUrl.split('/products-tmp/')[1]?.split('?')[0];
            if (filePath) {
              const newUrl = await copyImageToProduct(filePath, sellerId, true, marketId, productId);
              if (newUrl) {
                const updatedDescData = {
                  ...descData,
                  rendered_content: {
                    ...(rc as object),
                    url: newUrl,
                  },
                };
                await db
                  .update(productDescriptions)
                  .set({
                    descriptionData: updatedDescData as Record<string, unknown>,
                    updatedAt: new Date().toISOString(),
                  })
                  .where(eq(productDescriptions.id, desc.id));
                hasUpdates = true;
                console.log(`✅ [${productId}] Rendered description migrated: ${newUrl}`);
              }
            }
          }
        }

        if (hasUpdates) {
          results.push({ productId, status: 'success', message: '이미지 마이그레이션 완료' });
          migratedCount++;
        } else {
          results.push({ productId, status: 'skipped', message: '마이그레이션할 이미지 없음' });
        }
      } catch (productError) {
        console.error(`❌ [${productId}] Migration error:`, productError);
        results.push({ productId, status: 'failed', message: '마이그레이션 실패' });
        failedCount++;
      }
    }

    return {
      success: true,
      migratedCount,
      failedCount,
      skippedCount: productIds.length - migratedCount - failedCount,
      results,
    };
  } catch (error) {
    console.error('Migrate product images error:', error);
    return { success: false, error: '이미지 마이그레이션 중 오류가 발생했습니다.' };
  }
}

export async function updateProductRenderedImage(
  productId: string,
  renderedUrl: string,
  width: number,
  height: number,
  marketId: string,
  format: string = 'webp'
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: '인증되지 않은 사용자입니다.' };
  }

  const sellerId = user.id;

  try {
    let finalUrl = renderedUrl;
    if (renderedUrl.includes('products-tmp')) {
      const { copyImageToProduct } = await import('@/utils/editor-image-migration');
      const filePath = renderedUrl.split('/products-tmp/')[1]?.split('?')[0];
      if (filePath) {
        const newUrl = await copyImageToProduct(filePath, sellerId, true, marketId, productId);
        if (newUrl) {
          finalUrl = newUrl;
          console.log(`✅ [${productId}] Rendered image migrated: ${finalUrl}`);
        }
      }
    }

    const descriptionData = await db
      .select({
        id: productDescriptions.id,
        descriptionData: productDescriptions.descriptionData,
      })
      .from(productDescriptions)
      .where(eq(productDescriptions.productId, productId))
      .limit(1);

    if (!descriptionData || descriptionData.length === 0) {
      return { success: false, error: '상품 설명을 찾을 수 없습니다.' };
    }

    const desc = descriptionData[0];
    const descData = desc.descriptionData as Record<string, unknown>;
    const lang = typeof descData.language === 'string' ? descData.language : 'KO';

    const updatedDescData = {
      ...descData,
      language: lang,
      rendered_content: [
        {
          url: finalUrl,
          width,
          height,
          alt: 'detail_001',
        },
      ],
    };

    await db
      .update(productDescriptions)
      .set({
        descriptionData: updatedDescData,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(productDescriptions.id, desc.id));

    console.log(`✅ [${productId}] Rendered image updated: ${finalUrl}`);

    return { success: true, url: finalUrl };
  } catch (error) {
    console.error('Update product rendered image error:', error);
    return { success: false, error: '렌더링 이미지 업데이트 중 오류가 발생했습니다.' };
  }
}
