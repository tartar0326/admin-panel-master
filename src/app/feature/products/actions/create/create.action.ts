'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { marketAddress as marketAddressTable, products } from '@drizzle/schemas';
import { eq, desc, sql } from 'drizzle-orm';
import type { ExchangeRate } from '@/app/feature/products/types/market-localization.types';
import { ProductFormData } from '@/app/feature/products/types/product.types';
import { handleProductImageMigration } from '@/app/feature/products/actions/common/image-migration.utils';
import { cloneProductToVNWithTx } from '@/app/feature/products/actions/clone-product.actions';
import { getKRWtoVND } from '@/app/feature/products/actions/exchange-rate.actions';
import { validateProductData } from './validation.utils';
import { migrateImagesDuringCreation, rollbackProductImages } from './image-migration.utils';
import { insertProductToDb } from './db.utils';

/**
 * 상품 생성 함수 (Drizzle 트랜잭션 래퍼)
 * - 모든 DB 작업을 단일 트랜잭션으로 처리
 * - 실패 시 자동 롤백 (DB + 이미지)
 */
export async function createProduct(
  productData: ProductFormData,
  marketId?: string,
  marketAddress?: string | null,
  sellerId?: string
) {
  const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(7)}`;
  console.log(`🚀 [${uniqueId}] createProduct 함수 시작 (트랜잭션 모드) - 상품명: ${productData.name}`);

  // 이미지 마이그레이션 추적용 (롤백 시 삭제)
  let productIdForRollback: string | null = null;

  // ⚠️ 트랜잭션 시작 전에 환율 조회 (트랜잭션 내에서 db 사용 시 연결 풀 블로킹 방지)
  let preloadedExchangeRate: ExchangeRate | null = null;
  if (productData.country === 'KR') {
    console.log(`💱 [${uniqueId}] 트랜잭션 전 환율 조회 시작...`);
    preloadedExchangeRate = await getKRWtoVND();
    console.log(`💱 [${uniqueId}] 환율 조회 완료:`, preloadedExchangeRate);
  }

  try {
    // Drizzle 트랜잭션으로 모든 작업 수행
    const result = await db.transaction(async (tx) => {
      // 1. Validation
      // 클라이언트에서 세션스토리지 정보로 전달받은 데이터 사용
      if (!marketId) {
        throw new Error('Market ID is required (should be provided from sessionStorage)');
      }

      if (!sellerId) {
        throw new Error('Seller ID is required (should be provided from sessionStorage)');
      }

      const finalMarketId = marketId;
      console.log(`📍 [${uniqueId}] Seller ID: ${sellerId}, Market ID: ${finalMarketId}`);

      validateProductData(productData, uniqueId);

      // 2. Pre-generate Snowflake ID
      console.log(`🔄 [${uniqueId}] Snowflake ID 생성 중...`);
      const snowflakeStartTime = Date.now();
      const snowflakeResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
      const snowflakeRow = snowflakeResult[0] as { id: string | bigint } | undefined;
      if (!snowflakeRow) {
        throw new Error('Snowflake ID 생성 실패: 결과 없음');
      }
      const preGeneratedProductId = String(snowflakeRow.id);
      console.log(
        `🆔 [${uniqueId}] Snowflake ID 생성 완료: ${preGeneratedProductId} (${Date.now() - snowflakeStartTime}ms)`
      );

      // 3. Image Migration (Storage) - Parallel
      await migrateImagesDuringCreation(productData, sellerId, finalMarketId, preGeneratedProductId);
      productIdForRollback = preGeneratedProductId;

      // 4. Market Address Lookup
      let finalMarketAddress: string | null =
        productData.marketAddressId != null ? String(productData.marketAddressId) : null;
      if (!finalMarketAddress && finalMarketId) {
        try {
          console.log('🔍 [createProduct] 기본 출고지 조회 중... (market_id:', finalMarketId, ')');
          const marketAddressResult = await db
            .select({ id: marketAddressTable.id })
            .from(marketAddressTable)
            .where(eq(marketAddressTable.marketId, finalMarketId))
            .orderBy(desc(marketAddressTable.createdAt))
            .limit(1);

          if (marketAddressResult.length > 0) {
            finalMarketAddress = marketAddressResult[0].id;
            console.log('✅ [createProduct] 기본 출고지 조회 성공:', finalMarketAddress);
          } else {
            console.warn('⚠️ [createProduct] 기본 출고지를 찾을 수 없음');
          }
        } catch (error) {
          console.error('🚨 [createProduct] Market address query error:', error);
        }
      }

      // 5. DB Insertion
      const product = await insertProductToDb(
        tx,
        productData,
        preGeneratedProductId,
        finalMarketId,
        finalMarketAddress || '', // Pass empty string if null, validation handled in insertProductToDb via shipping logic checks if needed, but wait, shipping logic checks if finalMarketAddress is required for shipping info. insertProductToDb expects string.
        sellerId,
        uniqueId
      );

      // 6. Post-creation Image Migration (Move to permanent bucket if not done)
      // 상품 생성 성공 후 이미지를 products 버킷으로 이동
      // ⚠️ 이미지 마이그레이션은 Storage 작업이므로 트랜잭션 외부
      // 실패 시 rollbackProductImages에서 폴더 기반으로 삭제
      const imageUpdateData = await handleProductImageMigration(product.id, productData, sellerId, finalMarketId);

      if (imageUpdateData) {
        // 이미지 URL 업데이트 (트랜잭션)
        await tx
          .update(products)
          .set({
            images: imageUpdateData.images,
            thumbnailImage: imageUpdateData.thumbnailImage ?? undefined,
          })
          .where(eq(products.id, product.id));
        console.log('✅ 이미지 URL 업데이트 성공');
      }

      // 상품번호 자동 생성 및 업데이트 (트랜잭션)
      const productCode = `${product.id}-${productData.country}`;
      await tx.update(products).set({ productCode: productCode }).where(eq(products.id, product.id));
      console.log(`✅ [${uniqueId}] 상품번호 생성: ${productCode}`);

      // 7. VN Clone
      let vnProductId: string | undefined;

      console.log(`🔍 [${uniqueId}] VN 클론 조건 확인 - productData.country: ${productData.country}`);

      if (productData.country === 'KR') {
        console.log(`🇻🇳 [${uniqueId}] VN 상품 자동 생성 시작 (동일 트랜잭션)...`);

        const cloneResult = await cloneProductToVNWithTx(
          tx,
          product.id,
          productData,
          finalMarketId,
          sellerId || '',
          preloadedExchangeRate
        );
        vnProductId = cloneResult.vnProductId;
        console.log(`✅ [${uniqueId}] VN 상품 자동 생성 완료 - VN Product ID: ${vnProductId}`);
      }

      return {
        success: true,
        productId: product.id,
        product: product,
        vnProductId,
      };
    });

    console.log(`✅ [${uniqueId}] 트랜잭션 완료 - 상품 ID: ${result.product.id}`);

    revalidatePath('/products');

    return result;
  } catch (error) {
    console.error(`❌ [${uniqueId}] 트랜잭션 실패, 자동 롤백됨:`, error);

    if (productIdForRollback) {
      console.log(`🔄 [${uniqueId}] 이미지 롤백 시도 - Product ID: ${productIdForRollback}`);
      await rollbackProductImages(productIdForRollback, sellerId || '', marketId || '');
    }

    if (error instanceof Error && error.message.includes('needMarketApplication')) {
      throw error;
    }

    throw new Error(error instanceof Error ? error.message : 'Failed to create product');
  }
}
