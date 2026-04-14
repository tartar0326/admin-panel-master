'use server';

import { db } from '@/lib/db';
import { marketAddress as marketAddressTable, productShippingInfo } from '@drizzle/schemas';
import { eq, desc, sql } from 'drizzle-orm';
import { ProductFormData } from '@/app/feature/products/types/product.types';

export async function updateProductShippingInfo(
  productId: string,
  productData: ProductFormData,
  supabase: unknown,
  marketId: string
) {
  try {
    console.log('📦 [shipping] ENTRY:', {
      productId,
      marketAddressId: productData.marketAddressId,
      shippingCompany: productData.shippingCompany,
      useDefaultShippingInfo: productData.useDefaultShippingInfo,
    });

    if (productData.useDefaultShippingInfo) {
      await db.delete(productShippingInfo).where(eq(productShippingInfo.productId, productId));
      return;
    }

    const hasExplicitAddress = productData.marketAddressId && String(productData.marketAddressId).trim() !== '';
    const hasExplicitCompany = productData.shippingCompany && Number(productData.shippingCompany) > 0;

    // 기존 배송 정보 조회
    const existingShippingInfoResult = await db
      .select({
        id: productShippingInfo.id,
        companyId: productShippingInfo.companyId,
        marketAddress: productShippingInfo.marketAddress,
      })
      .from(productShippingInfo)
      .where(eq(productShippingInfo.productId, productId))
      .limit(1);
    const existingShippingInfo = existingShippingInfoResult[0];

    // shippingCompany가 '0' 또는 빈값이면 기존 DB 값 사용
    let finalCompanyId = Number(productData.shippingCompany);
    if (!finalCompanyId || finalCompanyId <= 0) {
      finalCompanyId = existingShippingInfo?.companyId ?? 0;
      console.log('⚠️ [shipping] shippingCompany missing from form, using existing DB value:', finalCompanyId);
    }

    // 택배사 ID가 여전히 없으면 업데이트 건너뜀
    if (finalCompanyId <= 0) {
      console.warn('⚠️ [shipping] No valid shippingCompany, skipping shipping info update');
      return;
    }

    // 출고지(marketAddress) 결정
    let finalMarketAddress: string | null = null;

    if (productData.marketAddressId) {
      try {
        const marketAddressIdStr = String(productData.marketAddressId);
        const addressExistsResult = await db
          .select({ id: marketAddressTable.id })
          .from(marketAddressTable)
          .where(eq(marketAddressTable.id, marketAddressIdStr))
          .limit(1);
        if (addressExistsResult[0]) finalMarketAddress = addressExistsResult[0].id;
      } catch (error) {
        console.error('⚠️ [shipping] marketAddress lookup failed:', error);
      }
    }

    // 폼에서 유효한 주소가 안 왔으면 기존 DB 값 사용
    if (!finalMarketAddress && existingShippingInfo?.marketAddress) {
      finalMarketAddress = existingShippingInfo.marketAddress;
      console.log('⚠️ [shipping] marketAddress missing from form, using existing DB value:', finalMarketAddress);
    }

    // 기존 DB 값도 없으면 마켓의 최신 출고지 사용
    if (!finalMarketAddress) {
      try {
        const marketAddressResult = await db
          .select({ id: marketAddressTable.id })
          .from(marketAddressTable)
          .where(eq(marketAddressTable.marketId, marketId))
          .orderBy(desc(marketAddressTable.createdAt))
          .limit(1);
        if (marketAddressResult[0]) finalMarketAddress = marketAddressResult[0].id;
      } catch (error) {
        console.error('⚠️ [shipping] fallback marketAddress lookup failed:', error);
      }
    }

    if (!finalMarketAddress) {
      console.warn('⚠️ [shipping] No valid marketAddress found, skipping shipping info update');
      return;
    }

    console.log('📦 [shipping] Updating shipping info:', {
      productId,
      companyId: finalCompanyId,
      marketAddress: finalMarketAddress,
    });

    const shippingDataDrizzle = {
      productId: productId,
      companyId: finalCompanyId,
      shippingDays: productData.deliveryPeriod || '1',
      returnCost: productData.returnShippingFee || 0,
      suburbExtraCost: productData.remoteAreaFee || 0,
      cost: 0,
      freeAbove: 0,
      marketAddress: finalMarketAddress,
      returnPolicy: '',
    };

    if (existingShippingInfo) {
      await db
        .update(productShippingInfo)
        .set(shippingDataDrizzle)
        .where(eq(productShippingInfo.productId, productId));
    } else {
      const shippingIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
      const shippingIdRow = shippingIdResult[0] as { id: string | bigint } | undefined;
      if (!shippingIdRow) throw new Error('Shipping Snowflake ID 생성 실패');
      await db.insert(productShippingInfo).values({
        id: String(shippingIdRow.id),
        ...shippingDataDrizzle,
        currency: 'KRW',
        country: 'KR',
        isInternational: false,
      });
    }
  } catch (error) {
    console.error('🚨 Update Product Shipping Info Error:', error);
    throw new Error(error instanceof Error ? error.message : 'Failed to update product shipping info');
  }
}
