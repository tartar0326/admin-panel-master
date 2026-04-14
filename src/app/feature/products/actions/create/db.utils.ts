import {
  products,
  productVariants,
  productCategories,
  productShippingInfo,
  marketSellers,
  categories,
} from '@drizzle/schemas';
import { eq, and, desc, sql } from 'drizzle-orm';
import {
  DrizzleTransaction,
  ProductFormData,
  ImageUploadResult,
} from '@/app/feature/products/types/product.types';
import { insertProductDescriptionWithTx, insertProductOptionsWithTx } from '@/app/feature/products/actions/tx-helpers';
import { Json } from '@/types/database.types';
import { Database } from '@/types/database.types.extended';
import { VALIDATION_CONSTANTS } from '@/utils/product-form-utils';
import { validateNumber } from '@/utils/product-form-utils';

function convertToImageType(imageResult: ImageUploadResult) {
  return {
    url: imageResult.url,
    width: imageResult.width,
    height: imageResult.height,
    alt: imageResult.alt,
  };
}

export async function insertProductToDb(
  tx: DrizzleTransaction,
  productData: ProductFormData,
  preGeneratedProductId: string,
  finalMarketId: string,
  finalMarketAddress: string,
  sellerId: string,
  uniqueId: string
) {
  // 이미지 URL 처리
  const thumbnailImage: ImageUploadResult = {
    url: productData.mainImageUrl || '',
    width: productData.mainImageWidth || 0,
    height: productData.mainImageHeight || 0,
    alt: 'Product thumbnail',
  };

  const detailImages: ImageUploadResult[] = productData.detailImagesMetadata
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

  // 할인 로직 구현
  const discountValue = productData.discountEnabled ? productData.discountValue || 0 : 0;

  // 베트남 상품일 때 display_name과 display_name_translations 처리
  const isVNProduct = productData.country === 'VN';
  let displayName = productData.name;
  let displayNameTranslations: Database['public']['Tables']['products']['Row']['display_name_translations'] = null;

  if (isVNProduct && productData.nameVN) {
    // 베트남 상품: display_name은 베트남어, display_name_translations에 한국어 JSONB로 저장
    displayName = productData.nameVN;
    if (productData.nameKR && productData.nameKR.trim() !== '') {
      const koreanName = productData.nameKR.trim();
      displayNameTranslations = [{ ko: koreanName }] as Json;
    } else {
      displayNameTranslations = [{ ko: displayName }] as Json;
    }
  } else {
    // 한국 상품: display_name은 한국어 그대로, display_name_translations도 한국어로 저장
    displayName = productData.name;
    displayNameTranslations = [{ ko: displayName }] as Json;
  }

  // 1. Insert into products table
  const productInsertValues = {
    id: preGeneratedProductId,
    displayName: displayName,
    marketId: finalMarketId,
    thumbnailImage: convertToImageType(thumbnailImage),
    images: detailImages.map(convertToImageType),
    displayPrice: validateNumber(
      Math.max(productData.salePrice || productData.price || 1, 1),
      'display_price',
      VALIDATION_CONSTANTS.MIN_PRICE,
      VALIDATION_CONSTANTS.MAX_PRICE
    ),
    currency: productData.currency as 'KRW' | 'VND' | 'USD',
    country: productData.country as 'KR' | 'VN',
    isActive: productData.saleStatus === 'on_sale',
    isPublished: true, // 초기값 true, 나중에 variant 체크 후 업데이트
    isDeleted: false,
    discount: Math.max(discountValue || 0, 0),
    discountIsPercentage: productData.discountIsPercentage || false,
    productCode: productData.productCode || null,
    displayNameTranslations: (displayNameTranslations || []) as Record<string, unknown>[],
    searchVector: '',
    meta: {
      brand: productData.brand || '',
      sku: productData.sku || '',
      isSoldOut: productData.isSoldOut || false,
      nationality: productData.nationality,
      displayChannels: productData.displayChannel || [],
    } as Record<string, unknown>,
  };

  console.log(`📝 [${uniqueId}] 상품 DB 삽입 시작...`);
  const insertStartTime = Date.now();
  const insertedProducts = await tx.insert(products).values(productInsertValues).returning();

  if (!insertedProducts || insertedProducts.length === 0) {
    throw new Error('Product creation failed: No data returned');
  }

  const product = insertedProducts[0];
  const insertTime = Date.now() - insertStartTime;
  console.log(`✅ [${uniqueId}] Product created successfully with Drizzle TX: ${product.id} (${insertTime}ms 소요)`);

  // 소유권 검증
  const sellerCheckResult = await tx
    .select({ sellerId: marketSellers.sellerId })
    .from(marketSellers)
    .where(and(eq(marketSellers.marketId, finalMarketId), eq(marketSellers.sellerId, sellerId)))
    .limit(1);

  if (!sellerCheckResult || sellerCheckResult.length === 0) {
    throw new Error('Ownership verification failed: No permission to create product options.');
  }

  // 2. Insert into product_variants table
  let allVariantsHaveZeroStock = true;

  if (
    productData.optionCombinations &&
    Array.isArray(productData.optionCombinations) &&
    productData.optionCombinations.length > 0
  ) {
    await insertProductOptionsWithTx(tx, productData, product.id);
    allVariantsHaveZeroStock = productData.optionCombinations.every((combo) => (combo.stockQuantity || 0) <= 0);
  } else {
    const stockQuantity = Math.max(0, Math.min(productData.stockQuantity || 0, Number.MAX_SAFE_INTEGER));
    allVariantsHaveZeroStock = stockQuantity <= 0;

    const variantIdResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
    const variantIdRow = variantIdResult[0] as { id: string | bigint } | undefined;
    if (!variantIdRow) throw new Error('Failed to generate Variant Snowflake ID');
    const variantId = String(variantIdRow.id);

    await tx.insert(productVariants).values({
      id: variantId,
      productId: product.id,
      sku: productData.sku || `${product.id}-default`,
      stock: stockQuantity,
      priceModifier: 0,
      isActive: true,
      isPublished: !allVariantsHaveZeroStock,
      meta: {
        options: {},
        additional_fees: 0,
      },
    });
  }

  // is_published 업데이트
  const hasDisplayChannel =
    productData.displayChannel && Array.isArray(productData.displayChannel) && productData.displayChannel.length > 0;
  const isDisplayActive = productData.saleStatus === 'on_sale';
  const isPublished = isDisplayActive && !!hasDisplayChannel && !allVariantsHaveZeroStock;
  if (product.isPublished !== isPublished) {
    await tx.update(products).set({ isPublished }).where(eq(products.id, product.id));
  }

  // 배송사 ID
  const shippingCompanyId =
    productData.shippingCompany && Number(productData.shippingCompany) > 0
      ? Number(productData.shippingCompany)
      : null;

  if (!shippingCompanyId) {
    throw new Error('Shipping company information is required. Please use default info or enter custom info.');
  }

  // market_address가 필수이므로 확인
  if (!finalMarketAddress) {
    throw new Error('Market address is required for shipping info');
  }

  const shippingData = {
    product_id: product.id,
    company_id: shippingCompanyId,
    cost: productData.shippingFee,
    free_above: 0,
    market_address: finalMarketAddress,
    return_cost: Number(productData.returnShippingFee) || 0,
    shipping_days: productData.deliveryPeriod,
    country: productData.country || 'KR',
    currency: productData.currency || 'KRW',
    return_policy: productData.exchangeReturnPeriod || 'no_return',
    is_international: productData.country === 'VN',
    suburb_extra_cost: Number(productData.remoteAreaFee) || 0,
  };

  // 병렬 처리: descriptions, shipping, categories
  const dbInsertPromises: Array<Promise<unknown>> = [];

  // 1. product_descriptions
  dbInsertPromises.push(insertProductDescriptionWithTx(tx, productData, product.id));

  // 2. product_shipping_info
  dbInsertPromises.push(
    (async () => {
      const shippingIdResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
      const shippingIdRow = shippingIdResult[0] as { id: string | bigint } | undefined;
      if (!shippingIdRow) throw new Error('Failed to generate Shipping Snowflake ID');
      const shippingId = String(shippingIdRow.id);

      return tx.insert(productShippingInfo).values({
        id: shippingId,
        productId: product.id,
        companyId: shippingData.company_id,
        cost: shippingData.cost,
        returnCost: shippingData.return_cost,
        suburbExtraCost: shippingData.suburb_extra_cost || 0,
        freeAbove: shippingData.free_above,
        currency: shippingData.currency || 'KRW',
        isInternational: shippingData.is_international || false,
        country: shippingData.country || 'KR',
        returnPolicy: shippingData.return_policy || 'no_return',
        shippingDays: shippingData.shipping_days,
        marketAddress: shippingData.market_address,
      });
    })()
  );

  // 3. product_categories
  const categoryData =
    typeof productData.category === 'string'
      ? { main: productData.category, middle: '', sub: '' }
      : productData.category;

  if (categoryData.main || typeof productData.category === 'string') {
    dbInsertPromises.push(
      (async () => {
        const categoryTag =
          categoryData.sub ||
          categoryData.middle ||
          categoryData.main ||
          (typeof productData.category === 'string' ? productData.category : '');

        const categoryRecordResult = await tx
          .select({ id: categories.id })
          .from(categories)
          .where(eq(categories.tag, categoryTag))
          .limit(1);

        if (!categoryRecordResult || categoryRecordResult.length === 0) {
          throw new Error(`Category not found. Category tag: ${categoryTag}`);
        }

        const categoryRecord = categoryRecordResult[0];
        const categoryIdResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
        const categoryIdRow = categoryIdResult[0] as { id: string | bigint } | undefined;
        if (!categoryIdRow) throw new Error('Failed to generate Category Snowflake ID');
        const categoryRelationId = String(categoryIdRow.id);

        return tx.insert(productCategories).values({
          id: categoryRelationId,
          productId: product.id,
          categoryId: categoryRecord.id,
        });
      })()
    );
  }

  if (dbInsertPromises.length > 0) {
    await Promise.all(dbInsertPromises);
  }

  return product;
}
