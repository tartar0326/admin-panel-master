'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import { validateNumber, validateStringLength, VALIDATION_CONSTANTS } from '@/utils/product-form-utils';
import { sanitizeHTML } from '@/utils/sanitize-html';
import { db } from '@/lib/db';
import { products } from '@drizzle/schemas';

import { eq } from 'drizzle-orm';
import { ProductFormData } from '@/app/feature/products/types/product.types';
import { ImageDto } from '@drizzle/dto/image.dto';
import { Database } from '@/types/database.types.extended';
import { Json } from '@/types/database.types';

import { handleProductImageMigration } from '@/app/feature/products/actions/common/image-migration.utils';
import { updateProductOptions } from './options.utils';
import { updateProductCategories } from './categories.utils';
import { updateProductShippingInfo } from './shipping.utils';
import { updateProductDescription } from './description.utils';

export async function updateProduct(productId: string, productData: ProductFormData, sellerId?: string) {
  try {
    const supabase = await createClient();

    if (!sellerId) {
      throw new Error('Seller ID is required (should be provided from sessionStorage)');
    }

    // 먼저 현재 상품 정보 조회 (marketId, country, displayNameTranslations)
    // ⚠️ 에디터 이미지 마이그레이션보다 먼저 조회해야 marketId를 알 수 있음
    const productBeforeUpdateResult = await db
      .select({
        id: products.id,
        marketId: products.marketId,
        country: products.country,
        displayNameTranslations: products.displayNameTranslations,
        isActive: products.isActive,
        isPublished: products.isPublished,
        meta: products.meta,
      })
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);
    const productBeforeUpdate = productBeforeUpdateResult[0] || null;
    if (!productBeforeUpdate?.marketId) {
      throw new Error('Product marketId not found, cannot migrate images.');
    }

    // ===== 에디터 이미지 마이그레이션 (products-tmp → products) =====
    console.log('📦 서버: 에디터 이미지 마이그레이션 시작 (업데이트)...');
    if (productData.description && sellerId) {
      // ✅ XSS 방지: HTML sanitization
      const sanitizedDescription = sanitizeHTML(productData.description);
      const { migrateEditorImages } = await import('@/utils/editor-image-migration');
      try {
        // marketId, productId 전달하여 올바른 경로(products/<market_id>/<product_id>/)에 저장
        const migrationResult = await migrateEditorImages(
          sanitizedDescription,
          sellerId,
          true,
          productBeforeUpdate.marketId,
          productId
        );
        productData.description = migrationResult.newContent;
        console.log(`✅ 서버: 에디터 이미지 마이그레이션 완료: ${migrationResult.migratedUrls.length}개 이미지 이동`);
      } catch (error) {
        console.error('🚨 서버: 에디터 이미지 마이그레이션 실패:', error);
        // 마이그레이션 실패해도 계속 진행 (원본 URL 사용)
      }
    }

    console.log('🔍 [updateProduct] 현재 상품 정보 (DB에서 조회):', {
      productId: productBeforeUpdate.id,
      country: productBeforeUpdate.country,
      isActive: productBeforeUpdate.isActive,
      isPublished: productBeforeUpdate.isPublished,
      meta: productBeforeUpdate.meta,
      displayNameTranslations: productBeforeUpdate.displayNameTranslations,
    });

    const imageUpdateData = await handleProductImageMigration(
      productId,
      productData,
      sellerId,
      productBeforeUpdate.marketId
    );

    // 할인 로직 (createProduct와 동일)
    const discountValue = productData.discountEnabled ? productData.discountValue || 0 : 0;

    // 베트남 상품일 때 display_name과 display_name_translations 처리
    const isVNProduct = productBeforeUpdate.country === 'VN';
    let displayName = productData.name;
    let displayNameTranslations:
      | Database['public']['Tables']['products']['Row']['display_name_translations']
      | null
      | undefined = undefined;

    if (isVNProduct && productData.nameVN) {
      // 베트남 상품: display_name은 베트남어, display_name_translations에 한국어 JSONB로 저장
      displayName = productData.nameVN;
      if (productData.nameKR && productData.nameKR.trim() !== '') {
        const koreanName = productData.nameKR.trim();
        displayNameTranslations = [{ ko: koreanName }] as Json;
      } else {
        displayNameTranslations = [{ ko: displayName }] as Json;
      }
    } else if (!isVNProduct && productData.name) {
      displayName = productData.name;
      displayNameTranslations = [{ ko: displayName }] as Json;
    }

    // 상품 업데이트 데이터 준비
    // ✅ 문자열 필드 trim 처리 (공백 제거)
    productData.name = productData.name?.trim() || '';
    if (productData.brand) productData.brand = productData.brand.trim();
    if (productData.sku) productData.sku = productData.sku.trim();
    if (productData.material) productData.material = productData.material.trim();
    if (productData.manufacturer) productData.manufacturer = productData.manufacturer.trim();
    if (productData.countryOfOrigin) productData.countryOfOrigin = productData.countryOfOrigin.trim();
    if (productData.warranty_options) productData.warranty_options = productData.warranty_options.trim();

    // ✅ 서버 사이드 데이터 검증
    try {
      validateNumber(
        productData.salePrice || productData.price || 0,
        '판매가',
        VALIDATION_CONSTANTS.MIN_PRICE,
        VALIDATION_CONSTANTS.MAX_PRICE
      );
      validateStringLength(productData.name, '상품명', VALIDATION_CONSTANTS.MAX_PRODUCT_NAME_LENGTH, 1);
    } catch (validationError) {
      const errorMessage = validationError instanceof Error ? validationError.message : '데이터 검증 실패';
      throw new Error(`데이터 검증 실패: ${errorMessage}`);
    }

    console.log('🔍 [updateProduct] saleStatus from form:', productData.saleStatus);
    console.log('🔍 [updateProduct] displayChannel from form:', productData.displayChannel);

    const updateData: Partial<typeof products.$inferInsert> = {
      displayName: displayName,
      displayPrice: validateNumber(
        Math.max(productData.salePrice || productData.price || 1, 1),
        'displayPrice',
        VALIDATION_CONSTANTS.MIN_PRICE,
        VALIDATION_CONSTANTS.MAX_PRICE
      ),
      isActive: productData.saleStatus === 'on_sale',
      discount: Math.min(Math.max(discountValue || 0, 0), 32767),
      discountIsPercentage: productData.discountIsPercentage || false,
      productCode: productData.productCode || null,
      updatedAt: new Date().toISOString(),
      country: productData.country,
      currency: productData.currency,
      meta: {
        brand: productData.brand || '',
        sku: productData.sku || '',
        isSoldOut:
          productData.isSoldOut !== undefined
            ? productData.isSoldOut
            : ((productBeforeUpdate.meta as Record<string, unknown>)?.isSoldOut as boolean) || false,
        nationality: (() => {
          if (!productData.nationality || !Array.isArray(productData.nationality)) {
            return ['KR', 'VN'];
          }
          if (productData.nationality.includes('VN') && productData.nationality.includes('KR')) {
            return ['KR', 'VN'];
          }
          return productData.nationality;
        })(),
        displayChannels:
          productData.displayChannel && Array.isArray(productData.displayChannel)
            ? productData.displayChannel
            : ['web', 'app'],
      } as Record<string, unknown>,
    };

    if (imageUpdateData) {
      if (imageUpdateData.thumbnailImage) {
        updateData.thumbnailImage = imageUpdateData.thumbnailImage;
      }
      if (imageUpdateData.images) {
        updateData.images = imageUpdateData.images as ImageDto[];
      }
    } else {
      updateData.thumbnailImage = {
        url: productData.mainImageUrl || '',
        width: productData.mainImageWidth || 0,
        height: productData.mainImageHeight || 0,
        alt: 'Product thumbnail',
      };
      updateData.images = productData.detailImagesMetadata
        ? productData.detailImagesMetadata.map((meta, index) => ({
            url: meta.url,
            width: meta.width,
            height: meta.height,
            alt: `Product detail ${index + 1}`,
          }))
        : productData.detailImageUrls.map((url, index) => ({
            url,
            width: 0,
            height: 0,
            alt: `Product detail ${index + 1}`,
          }));
    }

    let allVariantsHaveZeroStock = true;
    if (productData.optionCombinations && productData.optionCombinations.length > 0) {
      allVariantsHaveZeroStock = productData.optionCombinations.every(
        (combo) => (combo.stockQuantity || 0) <= 0
      );
    } else if (productData.stockQuantity !== undefined) {
      allVariantsHaveZeroStock = (productData.stockQuantity || 0) <= 0;
    }

    const hasDisplayChannel =
      productData.displayChannel && Array.isArray(productData.displayChannel) && productData.displayChannel.length > 0;
    const isDisplayActive = productData.saleStatus === 'on_sale';
    updateData.isPublished = isDisplayActive && !!hasDisplayChannel && !allVariantsHaveZeroStock;

    console.log('🔍 [updateProduct] Computed values:', {
      isActive: updateData.isActive,
      isPublished: updateData.isPublished,
      isDisplayActive,
      hasDisplayChannel,
    });

    if (isVNProduct) {
      if (displayNameTranslations !== undefined && displayNameTranslations !== null) {
        updateData.displayNameTranslations =
          displayNameTranslations as unknown as Database['public']['Tables']['products']['Update']['display_name_translations'];
      } else if (displayNameTranslations === null) {
        updateData.displayNameTranslations = null;
      }
    }

    // Drizzle로 상품 업데이트
    try {
      const drizzleUpdateData: Record<string, unknown> = {};

      // snake_case를 camelCase로 매핑
      if (updateData.displayName !== undefined) drizzleUpdateData.displayName = updateData.displayName;
      if (updateData.displayPrice !== undefined) drizzleUpdateData.displayPrice = updateData.displayPrice;
      if (updateData.discount !== undefined) drizzleUpdateData.discount = updateData.discount;
      if (updateData.discountIsPercentage !== undefined)
        drizzleUpdateData.discountIsPercentage = updateData.discountIsPercentage;
      if (updateData.isActive !== undefined) drizzleUpdateData.isActive = updateData.isActive;
      if (updateData.isPublished !== undefined) drizzleUpdateData.isPublished = updateData.isPublished;
      if (updateData.thumbnailImage !== undefined) drizzleUpdateData.thumbnailImage = updateData.thumbnailImage;
      if (updateData.images !== undefined) drizzleUpdateData.images = updateData.images;
      if (updateData.meta !== undefined) drizzleUpdateData.meta = updateData.meta;
      if (updateData.country !== undefined) drizzleUpdateData.country = updateData.country;
      if (updateData.currency !== undefined) drizzleUpdateData.currency = updateData.currency;
      if (updateData.productCode !== undefined) drizzleUpdateData.productCode = updateData.productCode;
      if (updateData.displayNameTranslations !== undefined)
        drizzleUpdateData.displayNameTranslations = updateData.displayNameTranslations;
      drizzleUpdateData.updatedAt = new Date().toISOString();

      await db.update(products).set(drizzleUpdateData).where(eq(products.id, productId));

      if (isVNProduct && displayNameTranslations !== undefined) {
        // display_name_translations check omitted for brevity, logic preserved in main update
      }
    } catch (updateError) {
      console.error('❌ [updateProduct] 업데이트 에러:', updateError);
      throw new Error(`Product update failed: ${updateError instanceof Error ? updateError.message : 'Unknown error'}`);
    }

    // 다른 관련 정보 업데이트
    await updateProductOptions(productId, sellerId ?? null, productData, supabase);
    const categoryForUpdate =
      typeof productData.category === 'string'
        ? { main: productData.category, middle: '', sub: '' }
        : productData.category;
    await updateProductCategories(productId, categoryForUpdate, supabase);
    await updateProductDescription(productId, productData, sellerId, productBeforeUpdate.marketId);
    await updateProductShippingInfo(productId, productData, supabase, productBeforeUpdate.marketId);

    revalidatePath('/products');

    return {
      success: true,
      productId,
    };
  } catch (error) {
    console.error('Update Product Server Action Error:', error);
    throw new Error(error instanceof Error ? error.message : 'Failed to update product');
  }
}
