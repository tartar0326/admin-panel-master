import { createClient } from '@/utils/supabase/server';
import { db } from '@/lib/db';
import {
  marketAddress as marketAddressTable,
  marketShippingInfo,
  shippingCompanies,
  products,
  productVariants,
  productDescriptions,
  productOptions,
  productOptionValues,
  productCategories,
  productShippingInfo,
  marketSellers,
} from '@drizzle/schemas';
import { eq, ilike, gte, lte, and, desc, asc, sql, inArray } from 'drizzle-orm';
import { ProductListParams, ProductFormData } from '@/app/feature/products/types/product.types';
import { isValidSnowflakeId } from '@/app/feature/products/utils/validation.utils';
import {
  extractRenderedChunksFromDescriptionData,
  summaryFromRenderedDescriptionData,
} from '@/utils/description-rendered-chunks';
import * as exchangeRateService from './exchange-rate.service';

export async function getMarketAddresses(marketId: string) {
  // marketId가 유효한 snowflake ID가 아니면 빈 배열 반환
  if (!isValidSnowflakeId(marketId)) {
    return {
      success: true,
      data: [],
    };
  }

  try {
    // Drizzle: 출고지 목록 가져오기
    const addresses = await db
      .select()
      .from(marketAddressTable)
      .where(eq(marketAddressTable.marketId, marketId))
      .orderBy(desc(marketAddressTable.createdAt));

    // Drizzle: market_shipping_info에서 현재 기본 출고지 UUID 가져오기
    const shippingInfoResult = await db
      .select({ marketAddressId: marketShippingInfo.marketAddress })
      .from(marketShippingInfo)
      .where(eq(marketShippingInfo.marketId, marketId))
      .limit(1);

    const defaultAddressId = shippingInfoResult.length > 0 ? shippingInfoResult[0].marketAddressId : null;

    // 기본 출고지 설정 (id를 항상 문자열로 내보내서 직렬화/폼에서 "00" 붙는 오류 방지)
    const defaultIdStr = defaultAddressId != null ? String(defaultAddressId) : null;
    const addressesWithDefault = (addresses || []).map((addr) => ({
      ...addr,
      id: String(addr.id),
      is_default: String(addr.id) === defaultIdStr,
    }));

    return {
      success: true,
      data: addressesWithDefault,
    };
  } catch (error) {
    console.error('Failed to fetch market addresses:', error);
    return {
      success: false,
      data: [],
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export async function getShippingCompanies(country?: 'KR' | 'VN' | 'US' | 'JP' | 'CN') {
  try {
    // Drizzle: shipping_companies 조회
    let query = db
      .select({
        id: shippingCompanies.id,
        name: shippingCompanies.name,
        enName: shippingCompanies.enName,
        country: shippingCompanies.country,
      })
      .from(shippingCompanies);

    // 국가 필터 적용
    if (country) {
      query = query.where(eq(shippingCompanies.country, country)) as typeof query;
    }

    const companiesData = await query.orderBy(asc(shippingCompanies.id));

    return {
      success: true,
      data: companiesData.map((c) => ({
        id: c.id.toString(),
        name: c.name,
        en_name: c.enName,
        country: c.country,
      })),
    };
  } catch (error) {
    console.error('Shipping companies fetch error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch shipping companies',
      data: [],
    };
  }
}

export async function getProducts(params: ProductListParams = {}, marketId?: string) {
  try {
    console.log('\n🔍 [getProducts] ========== 상품 조회 시작 (Drizzle) ==========');

    // marketId가 없으면 빈 결과 반환
    if (!marketId) {
      console.warn('❌ [getProducts] marketId가 없음 - 빈 배열 반환');
      return {
        products: [],
        pagination: {
          current: 1,
          total: 0,
          count: 0,
          limit: params.limit || 10,
        },
        categories: [],
        statusCounts: {},
        totalStats: {},
      };
    }

    const { category, status, page = 1, limit = 10, search, country } = params;
    console.log('📋 [getProducts] 요청 파라미터:', { marketId, category, status, page, limit, search, country });

    // 조건 배열 생성
    const conditions = [eq(products.marketId, marketId), eq(products.isDeleted, false)];

    // 국가 필터 적용
    if (country === 'korea') {
      conditions.push(eq(products.country, 'KR'));
      console.log('  ✓ 국가 필터 추가: KR');
    } else if (country === 'vietnam') {
      conditions.push(eq(products.country, 'VN'));
      console.log('  ✓ 국가 필터 추가: VN');
    }

    // 카테고리 필터
    if (category && category !== 'all') {
      conditions.push(ilike(products.searchVector, `%${category}%`));
      console.log('  ✓ 카테고리 필터 추가:', category);
    }

    // 상태 필터
    if (status && status !== 'all') {
      const isActive = status === 'selling' || status === 'displayed';
      conditions.push(eq(products.isActive, isActive));
      console.log('  ✓ 상태 필터 추가:', { status, isActive });
    }

    // 날짜 필터
    if (params.createdFrom) {
      conditions.push(gte(products.createdAt, params.createdFrom));
      console.log('  📅 시작 날짜 필터:', params.createdFrom);
    }
    if (params.createdTo) {
      conditions.push(lte(products.createdAt, params.createdTo));
      console.log('  📅 종료 날짜 필터:', params.createdTo);
    }

    // 검색 필터 (display_name, meta->brand, meta->productCode)
    if (search) {
      conditions.push(
        sql`(
          ${products.displayName} ILIKE ${`%${search}%`} OR
          ${products.meta}->>'brand' ILIKE ${`%${search}%`} OR
          ${products.meta}->>'productCode' ILIKE ${`%${search}%`}
        )`
      );
      console.log('  🔍 검색 필터 추가:', search);
    }

    console.log('✅ [getProducts] 총', conditions.length, '개 조건 생성 완료');

    // 전체 개수 조회
    console.log('🔢 [getProducts] 전체 개수 조회 중...');
    const countResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(and(...conditions));

    const totalCount = countResult[0]?.count || 0;
    console.log('📊 [getProducts] 전체 개수:', totalCount);

    // 상품 목록 조회 (product_variants와 함께)
    const offset = (page - 1) * limit;
    console.log('📦 [getProducts] 상품 목록 조회 중... (페이지:', page, ', 개수:', limit, ')');

    const productsData = await db
      .select({
        id: products.id,
        displayName: products.displayName,
        thumbnailImage: products.thumbnailImage,
        images: products.images,
        displayPrice: products.displayPrice,
        discount: products.discount,
        country: products.country,
        discountIsPercentage: products.discountIsPercentage,
        currency: products.currency,
        searchVector: products.searchVector, // categoryPath 대신 searchVector 사용
        isActive: products.isActive,
        isPublished: products.isPublished,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
        meta: products.meta,
        marketId: products.marketId,
        productCode: products.productCode,
      })
      .from(products)
      .where(and(...conditions))
      .orderBy(desc(products.createdAt))
      .limit(limit)
      .offset(offset);

    console.log('✅ [getProducts] 상품 데이터 조회 완료:', productsData.length, '개');

    // product_variants 조회 (별도 쿼리)
    const productIds = productsData.map((p) => p.id);
    let variantsData: Array<{
      productId: string;
      id: string;
      stock: number | null;
      priceModifier: number | null;
      isActive: boolean;
      isPublished: boolean;
    }> = [];

    if (productIds.length > 0) {
      variantsData = await db
        .select({
          productId: productVariants.productId,
          id: productVariants.id,
          stock: productVariants.stock,
          priceModifier: productVariants.priceModifier,
          isActive: productVariants.isActive,
          isPublished: productVariants.isPublished,
        })
        .from(productVariants)
        .where(inArray(productVariants.productId, productIds));

      console.log('✅ [getProducts] variants 조회 완료:', variantsData.length, '개');
    }

    // variants를 product별로 그룹화
    const variantsByProduct = new Map<string, typeof variantsData>();
    variantsData.forEach((v) => {
      if (!variantsByProduct.has(v.productId)) {
        variantsByProduct.set(v.productId, []);
      }
      variantsByProduct.get(v.productId)!.push(v);
    });

    // 🚀 최적화: 다른 국가 버전 존재 여부 확인 - 필요한 상품만 조회
    const originProductIds = new Set<string>();
    productsData.forEach((p) => {
      const meta = p.meta as Record<string, unknown> | null;
      const originId = meta?.originProductId as string | undefined;
      // originId가 유효한 문자열이고 snowflake 형식인지 확인
      if (originId && typeof originId === 'string' && originId.length > 0 && /^\d+$/.test(originId)) {
        originProductIds.add(originId);
      }
      originProductIds.add(p.id);
    });

    // 🎯 필요한 상품만 조회 (전체가 아닌 관련 상품만)
    // 유효한 ID만 필터링
    const relatedProductIds = [...productIds, ...Array.from(originProductIds)].filter(
      (id) => id && typeof id === 'string' && id.length > 0 && /^\d+$/.test(id)
    );
    console.log('🔍 [getProducts] 관련 상품 조회 중... (', relatedProductIds.length, '개)');

    // 관련 상품이 있을 때만 조회
    let relatedProducts: Array<{
      id: string;
      country: string;
      productCode: string | null;
      meta: unknown;
    }> = [];

    if (relatedProductIds.length > 0) {
      relatedProducts = await db
        .select({
          id: products.id,
          country: products.country,
          productCode: products.productCode,
          meta: products.meta,
        })
        .from(products)
        .where(
          and(inArray(products.id, relatedProductIds), eq(products.marketId, marketId), eq(products.isDeleted, false))
        );
    }

    console.log('✅ [getProducts] 관련 상품 조회 완료:', relatedProducts.length, '개');

    // productId별 매핑 생성 (originProductId 기반) - 최적화된 알고리즘
    const productVersionMap = new Map<string, { hasKR: boolean; hasVN: boolean }>();

    // 1단계: 모든 관련 상품의 originProductId 매핑 생성
    const originToClones = new Map<string, Array<{ id: string; country: string }>>();
    relatedProducts.forEach((p) => {
      const meta = p.meta as Record<string, unknown> | null;
      const originId = meta?.originProductId as string | undefined;

      if (originId) {
        if (!originToClones.has(originId)) {
          originToClones.set(originId, []);
        }
        originToClones.get(originId)!.push({ id: p.id, country: p.country });
      }
    });

    // 2단계: 각 상품의 버전 정보 생성 (O(n) 복잡도)
    productsData.forEach((p) => {
      const meta = p.meta as Record<string, unknown> | null;
      const originId = meta?.originProductId as string | undefined;

      // 이 상품이 클론인 경우
      if (originId) {
        if (!productVersionMap.has(originId)) {
          productVersionMap.set(originId, { hasKR: false, hasVN: false });
        }
        const versions = productVersionMap.get(originId)!;
        if (p.country === 'KR') versions.hasKR = true;
        if (p.country === 'VN') versions.hasVN = true;
      }

      // 이 상품의 클론들 확인
      const clones = originToClones.get(p.id);
      if (clones && clones.length > 0) {
        if (!productVersionMap.has(p.id)) {
          productVersionMap.set(p.id, { hasKR: p.country === 'KR', hasVN: p.country === 'VN' });
        }
        const versions = productVersionMap.get(p.id)!;
        clones.forEach((clone) => {
          if (clone.country === 'KR') versions.hasKR = true;
          if (clone.country === 'VN') versions.hasVN = true;
        });
      }
    });

    const transformedProducts = productsData.map((product, index) => {
      // 가격 계산: display_price는 할인 전 원가
      const discount = product.discount || 0;
      const isPercentage = product.discountIsPercentage || false;
      let originalPrice = product.displayPrice;
      let discountAmount = 0;

      if (discount > 0) {
        if (isPercentage) {
          originalPrice = product.displayPrice;
          discountAmount = Math.round(product.displayPrice * (discount / 100));
        } else {
          originalPrice = product.displayPrice;
          discountAmount = discount;
        }
      }

      const meta = product.meta as Record<string, unknown> | null;

      // 다른 국가 버전 존재 확인
      let hasKRVersion = product.country === 'KR';
      let hasVNVersion = product.country === 'VN';

      const versions = productVersionMap.get(product.id);
      if (versions) {
        hasKRVersion = versions.hasKR;
        hasVNVersion = versions.hasVN;
      }

      // 이 상품의 variants 가져오기
      const productVariantsForThis = variantsByProduct.get(product.id) || [];
      const firstVariant = productVariantsForThis[0];

      const thumbnailImage = product.thumbnailImage as { url?: string } | null;

      const transformed = {
        id: product.id,
        name: product.displayName,
        brand: (meta?.brand as string) || '',
        productCode: product.productCode || `TBD`,
        category: {
          main: product.searchVector || 'Other', // searchVector에서 카테고리 정보 추출
          middle: '',
          sub: '',
        },
        price: originalPrice, // 판매가 (할인 전 원가)
        discountedPrice: discountAmount > 0 ? discountAmount : null, // 할인가 (할인 금액)
        currency: product.currency,
        country: product.country || 'KR', // 판매 국가 (KR/VN)
        stock: firstVariant?.stock || 0,
        status: product.isActive ? 'selling' : 'private',
        image: thumbnailImage?.url || '',
        isSoldOut: (meta?.isSoldOut as boolean) || false, // 품절 여부
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
        sku: (meta?.sku as string) || '',
        hasKRVersion,
        hasVNVersion,
      };

      console.log(`✅ [getProducts] Transformed product ${index}:`, {
        id: transformed.id,
        idType: typeof transformed.id,
        name: transformed.name,
        country: transformed.country,
        hasKRVersion,
        hasVNVersion,
      });

      return transformed;
    });

    // 전체 필터 제거됨 - 항상 국가별로 필터링
    const finalProducts = transformedProducts;

    console.log('🎉 [getProducts] 상품 조회 성공:', {
      반환데이터수: finalProducts.length,
      페이지정보: {
        현재페이지: page,
        전체페이지: Math.ceil(totalCount / limit),
        전체개수: totalCount,
      },
    });
    console.log('🔍 [getProducts] ========== 상품 조회 완료 ==========\n');

    return {
      products: finalProducts,
      pagination: {
        current: page,
        total: Math.ceil(totalCount / limit),
        count: totalCount,
        limit: limit,
      },
      categories: [],
      statusCounts: {},
      totalStats: {},
    };
  } catch (error) {
    console.error('❌ [getProducts] 예상치 못한 에러 발생:', error);
    console.error('❌ [getProducts] 에러 상세:', {
      name: error instanceof Error ? error.name : 'Unknown',
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    // 에러 발생 시 빈 결과 반환 (500 에러 방지)
    return {
      products: [],
      pagination: {
        current: 1,
        total: 0,
        count: 0,
        limit: params.limit || 10,
      },
      categories: [],
      statusCounts: {},
      totalStats: {},
      error: error instanceof Error ? error.message : 'Failed to fetch products',
    };
  }
}

export async function getProductById(productId: string) {
  try {
    const product = await db.query.products.findFirst({
      where: eq(products.id, productId),
      with: {
        productVariants: true,
        productDescriptions: true,
        productOptions: {
          with: {
            productOptionValues: true,
          },
        },
        productCategories: {
          with: {
            category: {
              columns: {
                tag: true,
              },
            },
          },
        },
        productShippingInfos: true,
      },
    }).catch((error: unknown) => {
      console.error('❌ [SERVER] Get product by ID error:', error);
      return null;
    });

    if (product === null) {
      return { success: false, error: 'Database error occurred' };
    }

    if (!product) {
      console.error('❌ [SERVER] Product not found in database');
      return { success: false, error: 'Product not found' };
    }

    // product_categories에서 카테고리 정보 추출
    const parseCategoryFromDatabase = (productCategories: { category: { tag: string } }[]) => {
      if (!productCategories || productCategories.length === 0) {
        return { main: '', middle: '', sub: '' };
      }

      const tag = productCategories[0]?.category?.tag || '';
      const result = { main: '', middle: '', sub: '' };

      if (!tag) {
        return result;
      }

      const parts = tag.split(':');

      if (parts.length === 1) {
        result.main = parts[0];
        result.middle = '';
        result.sub = '';
      } else if (parts.length === 2) {
        result.main = parts[0];
        result.middle = tag;
        result.sub = '';
      } else if (parts.length >= 3) {
        result.main = parts[0];
        result.middle = `${parts[0]}:${parts[1]}`;
        result.sub = tag;
      }

      return result;
    };

    // product_options 데이터를 UI 형식으로 변환
    const convertOptionsToFormData = (
      productOptions: Array<{
        id: string;
        name: string;
        productOptionValues?: Array<{
          id: string;
          value: string;
        }>;
      }>,
      productVariants: Array<{
        id: string;
        stock?: number;
        priceModifier?: string | number;
        isPublished?: boolean;
        meta?: {
          options?: Record<string, string>;
          isRepresentative?: boolean;
        };
      }>
    ) => {
      if (!productOptions || productOptions.length === 0) {
        return {
          optionType: 'none' as const,
          optionGroups: [],
          optionCombinations: [],
        };
      }

      // 할인 전 원가 계산
      const displayPrice = parseFloat(String(product.displayPrice)) || 0;
      const discount = product.discount || 0;
      const isPercentage = product.discountIsPercentage || false;

      let originalPrice = displayPrice;
      if (discount > 0) {
        if (isPercentage) {
          originalPrice = displayPrice / (1 - discount / 100);
        } else {
          originalPrice = displayPrice + discount;
        }
      }

      // 1. 옵션 그룹 변환
      const optionGroups = productOptions.map((option) => ({
        id: option.id,
        name: option.name,
        values: (option.productOptionValues || []).map((value) => ({
          id: value.id,
          value: value.value,
        })),
      }));

      // 2. 옵션 조합 변환
      const optionCombinations = (productVariants || []).map((variant, index: number) => {
        const optionsObj = (variant.meta?.options || {}) as Record<string, string>;
        const optionItems = Object.entries(optionsObj)
          .filter(([, value]) => value !== undefined)
          .map(([key, value]) => `${key}:${value}`)
          .join(', ');

        const isRepresentative = (variant.meta as { isRepresentative?: boolean })?.isRepresentative ?? false;

        const result = {
          id: variant.id || String(index + 1),
          optionItems: optionItems,
          finalPrice: Math.round(originalPrice + (parseFloat(String(variant.priceModifier)) || 0)),
          stockQuantity: variant.stock || 0,
          isDisplayed: variant.isPublished !== false,
          isRepresentative: isRepresentative,
          selected: isRepresentative,
        };

        return result;
      });

      return {
        optionType: 'option_product' as const,
        optionGroups,
        optionCombinations,
      };
    };

    const safeVariants = (product.productVariants || []).map(
      (v: (typeof product.productVariants)[number]) => {
        const variantMeta = v.meta as { options?: Record<string, string>; isRepresentative?: boolean } | null;

        return {
          id: v.id,
          stock: v.stock,
          priceModifier: v.priceModifier,
          isPublished: v.isPublished,
          meta: {
            options: variantMeta?.options
              ? (Object.fromEntries(
                Object.entries(variantMeta.options).filter(([, value]) => value !== undefined)
              ) as Record<string, string>)
              : {},
            isRepresentative: variantMeta?.isRepresentative,
          },
        };
      }
    );
    const optionData = convertOptionsToFormData(product.productOptions, safeVariants);

    // 상품 언어 결정
    const isVNProduct = product.productCode?.includes('-VN');
    const targetLanguage = isVNProduct ? 'vi' : 'ko';

    // 해당 언어의 productDescriptions 찾기
    const productDesc =
      product.productDescriptions?.find((desc: { language: string }) => desc.language === targetLanguage) ||
      product.productDescriptions?.[0];

    const productMeta = product.meta as Record<string, unknown> | undefined;
    const formData: ProductFormData = {
      name: product.displayName || '',
      productCode: product.productCode || '',
      category: parseCategoryFromDatabase(product.productCategories || []),
      brand: (productMeta?.brand as string) || '',
      sku: (productMeta?.sku as string) || '',
      saleStatus: product.isActive ? 'on_sale' : 'suspended',
      isSoldOut: (productMeta?.isSoldOut as boolean) || false,
      nationality: (productMeta?.nationality as string[]) || ['KR'],
      displayChannel: (productMeta?.displayChannels as string[]) || ['app', 'web'],
      country: (product as Record<string, unknown>).country as 'VN' | 'KR' | 'US' | 'JP' | 'CN',
      currency: product.currency,

      consumerPrice: (() => {
        const displayPrice = parseFloat(String(product.displayPrice)) || 0;
        const discount = product.discount || 0;
        const isPercentage = product.discountIsPercentage || false;

        if (discount > 0) {
          if (isPercentage) {
            return Math.round(displayPrice / (1 - discount / 100));
          } else {
            return Math.round(displayPrice + discount);
          }
        }
        return displayPrice;
      })(),
      salePrice: (() => {
        const displayPrice = parseFloat(String(product.displayPrice)) || 0;
        const discount = product.discount || 0;
        const isPercentage = product.discountIsPercentage || false;

        if (discount > 0) {
          if (isPercentage) {
            return Math.round(displayPrice / (1 - discount / 100));
          } else {
            return Math.round(displayPrice + discount);
          }
        }
        return displayPrice;
      })(),
      stockQuantity:
        product.productVariants?.reduce(
          (total: number, variant: { stock?: number }) => total + (variant.stock || 0),
          0
        ) || 0,
      discountEnabled: product.discount > 0,
      discountIsPercentage: product.discountIsPercentage || false,
      discountValue: product.discount || 0,

      price: (() => {
        const displayPrice = parseFloat(String(product.displayPrice)) || 0;
        const discount = product.discount || 0;
        const isPercentage = product.discountIsPercentage || false;

        if (discount > 0) {
          if (isPercentage) {
            return Math.round(displayPrice / (1 - discount / 100));
          } else {
            return Math.round(displayPrice + discount);
          }
        }
        return displayPrice;
      })(),
      discountType: product.discountIsPercentage ? ('rate' as const) : ('amount' as const),
      discountRate: product.discountIsPercentage ? product.discount || 0 : 0,
      discountAmount: !product.discountIsPercentage ? product.discount || 0 : 0,

      optionType: optionData.optionType,
      optionGroups: optionData.optionGroups,
      optionCombinations: optionData.optionCombinations,

      mainImage: null,
      mainImagePreview: product.thumbnailImage?.url || '',
      mainImageUrl: product.thumbnailImage?.url || '',
      detailImages: [],
      detailImagePreviews: (() => {
        if (!product.images) return [];
        let parsedImages;
        if (typeof product.images === 'string') {
          try {
            parsedImages = JSON.parse(product.images);
          } catch (error) {
            console.error('❌ [DETAIL IMAGE DEBUG] JSON parse error:', error);
            return [];
          }
        } else {
          parsedImages = product.images;
        }
        if (!Array.isArray(parsedImages)) return [];
        return parsedImages.map((img: { alt?: string; url: string; width?: number; height?: number }) => img.url);
      })(),
      detailImageUrls: (() => {
        if (!product.images) return [];
        let parsedImages;
        if (typeof product.images === 'string') {
          try {
            parsedImages = JSON.parse(product.images);
          } catch (error) {
            console.error('❌ [DETAIL IMAGE DEBUG] JSON parse error for URLs:', error);
            return [];
          }
        } else {
          parsedImages = product.images;
        }
        if (!Array.isArray(parsedImages)) return [];
        return parsedImages.map((img: { alt?: string; url: string; width?: number; height?: number }) => img.url);
      })(),

      description: String((productDesc?.descriptionData as { content?: string })?.content || ''),
      ...(() => {
        const s = summaryFromRenderedDescriptionData(productDesc?.descriptionData);
        return {
          renderedDescriptionUrl: s.url,
          renderedDescriptionWidth: s.width,
          renderedDescriptionHeight: s.height,
        };
      })(),
      renderedDescriptionChunks: extractRenderedChunksFromDescriptionData(productDesc?.descriptionData),
      material: String(productDesc?.matter || ''),
      countryOfOrigin: productDesc?.manufacturingCountry,
      manufacturer: String(productDesc?.manufacturingCompany || ''),
      warranty_options: String(productDesc?.warrantyOptions || ''),

      shippingType: 'free',
      shippingFee: 0,
      shippingCompany: product.productShippingInfos?.[0]?.companyId
        ? String(product.productShippingInfos?.[0]?.companyId)
        : '',
      marketAddressId:
        product.productShippingInfos?.[0]?.marketAddress != null
          ? String(product.productShippingInfos[0].marketAddress)
          : '',
      deliveryPeriod: product.productShippingInfos?.[0]?.shippingDays || '1',
      returnShippingFee: product.productShippingInfos?.[0]?.returnCost || 0,
      remoteAreaFee: product.productShippingInfos?.[0]?.suburbExtraCost || 0,
      useDefaultShippingInfo: !product.productShippingInfos?.[0]?.companyId,

      exchangeReturnPeriod: '7days',
      returnPolicy: '',
    };

    return { success: true, data: formData };
  } catch (error) {
    console.error('Get product by ID error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: errorMessage };
  }
}

export async function getDefaultShippingInfo(marketId?: string): Promise<{
  success: boolean;
  data?: Array<{
    id: string;
    cost?: number;
    return_cost?: number;
    suburb_extra_cost?: number;
    free_above?: number;
    currency?: string;
    country?: string;
    company_id?: number;
    is_international?: boolean;
    shipping_days?: number;
    return_policy?: string | null;
    market_address?: string | null;
  }>;
  error?: string;
}> {
  try {
    if (!marketId) {
      return { success: false, error: 'Market ID is required' };
    }

    if (!isValidSnowflakeId(marketId)) {
      return { success: true, data: [] };
    }

    console.log(`🔍 [getDefaultShippingInfo] marketId: ${marketId}`);
    const shippingInfoData = await db
      .select()
      .from(marketShippingInfo)
      .where(eq(marketShippingInfo.marketId, marketId));

    console.log(`🔍 [getDefaultShippingInfo] 조회 결과:`, shippingInfoData);

    if (shippingInfoData && shippingInfoData.length > 0) {
      const formattedData = shippingInfoData.map((info) => ({
        id: info.id,
        cost: info.cost || 0,
        return_cost: info.returnCost || 0,
        suburb_extra_cost: info.suburbExtraCost || 0,
        free_above: info.freeAbove || 0,
        currency: (info.currency || 'KRW') as string,
        country: (info.country || 'KR') as string,
        company_id: info.companyId,
        is_international: info.isInternational || false,
        shipping_days: Number(info.shippingDays) || 0,
        return_policy: info.returnPolicy,
        market_address: info.marketAddress != null ? String(info.marketAddress) : null,
      }));

      return { success: true, data: formattedData as typeof formattedData };
    }

    return { success: true, data: [] };
  } catch (error) {
    console.error('Get market shipping info error:', error);
    return { success: false, error: 'An error occurred while fetching market shipping information' };
  }
}

export async function checkLinkedProducts(productIds: string[]) {
  try {
    const productsData = await db
      .select({ id: products.id, country: products.country, productCode: products.productCode })
      .from(products)
      .where(inArray(products.id, productIds));

    if (!productsData || productsData.length === 0) {
      // TODO: i18n - Replace Korean error message when API supports locale detection
      return { success: false, error: 'Failed to fetch product information.' };
    }

    const krProducts = productsData.filter((p) => p.country === 'KR');

    if (krProducts.length === 0) {
      return { success: true, canDelete: true, blockedProducts: [] };
    }

    const krProductCodes = krProducts.map((p) => p.productCode).filter(Boolean) as string[];

    if (krProductCodes.length === 0) {
      return { success: true, canDelete: true, blockedProducts: [] };
    }

    const linkedProducts = await db
      .select({
        id: products.id,
        productCode: products.productCode,
        displayName: products.displayName,
        country: products.country,
      })
      .from(products)
      .where(and(eq(products.country, 'VN'), inArray(products.productCode, krProductCodes)));

    if (linkedProducts && linkedProducts.length > 0) {
      const blockedProducts = krProducts
        .filter((kr) => linkedProducts.some((vn) => vn.productCode === kr.productCode))
        .map((p) => ({
          id: p.id,
          productCode: p.productCode,
          linkedCount: linkedProducts.filter((vn) => vn.productCode === p.productCode).length,
        }));

      return {
        success: true,
        canDelete: false,
        blockedProducts,
        // TODO: i18n - Replace Korean message when API supports locale detection
        message: 'Cannot delete: some selected products have linked Vietnam products.',
      };
    }

    return { success: true, canDelete: true, blockedProducts: [] };
  } catch (error) {
    console.error('Check linked products error:', error);
    // TODO: i18n - Replace Korean error message when API supports locale detection
    return { success: false, error: 'Error checking linked products.' };
  }
}

export async function generateProductExcel(productIds: string[]) {
  try {
    const productsData = await db
      .select({
        id: products.id,
        productCode: products.productCode,
        displayName: products.displayName,
        country: products.country,
        displayPrice: products.displayPrice,
        currency: products.currency,
        isActive: products.isActive,
        meta: products.meta,
        createdAt: products.createdAt,
      })
      .from(products)
      .where(inArray(products.id, productIds))
      .orderBy(desc(products.createdAt));

    if (!productsData || productsData.length === 0) {
      // TODO: i18n - Replace Korean error message when API supports locale detection
      return { success: false, error: 'Failed to fetch product information.' };
    }

    const excelData = productsData.map((product) => {
      const meta = (product.meta as Record<string, unknown>) || {};
      return {
        'Product No.': product.productCode || '-',
        'Product Name': product.displayName,
        Country: product.country === 'KR' ? 'Korea' : 'Vietnam',
        Price: product.displayPrice,
        Currency: product.currency,
        'Display Status': product.isActive ? 'Displayed' : 'Hidden',
        'Sold Out Status': meta.isSoldOut ? 'Sold Out' : 'On Sale',
        'Registration Date': new Date(product.createdAt).toLocaleDateString('ko-KR'),
      };
    });

    return { success: true, data: excelData };
  } catch (error) {
    console.error('Generate product excel error:', error);
    // TODO: i18n - Replace Korean error message when API supports locale detection
    return { success: false, error: 'Error generating Excel data.' };
  }
}

export async function getProductDescriptionsForRerender(productIds: string[]) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    // TODO: i18n - Replace Korean error message when API supports locale detection
    return { success: false, error: 'Unauthorized user.', products: [] };
  }

  try {
    const results: {
      productId: string;
      htmlContent: string;
      marketId: string;
    }[] = [];

    for (const productId of productIds) {
      const productData = await db
        .select({
          id: products.id,
          marketId: products.marketId,
        })
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);

      if (!productData || productData.length === 0) {
        continue;
      }

      const descriptionData = await db
        .select({
          descriptionData: productDescriptions.descriptionData,
        })
        .from(productDescriptions)
        .where(eq(productDescriptions.productId, productId))
        .limit(1);

      if (descriptionData && descriptionData.length > 0) {
        const descData = descriptionData[0].descriptionData as { content?: string };
        if (descData?.content) {
          results.push({
            productId,
            htmlContent: descData.content,
            marketId: String(productData[0].marketId),
          });
        }
      }
    }

    return {
      success: true,
      products: results,
      sellerId: user.id,
    };
  } catch (error) {
    console.error('Get product descriptions for rerender error:', error);
    // TODO: i18n - Replace Korean error message when API supports locale detection
    return { success: false, error: 'Error fetching product information.', products: [] };
  }
}

export async function getProductDisplayNameTranslations(productId: string) {
  try {
    const result = await db
      .select({ displayNameTranslations: products.displayNameTranslations })
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);

    return {
      success: true,
      data: result[0]?.displayNameTranslations || null,
    };
  } catch (error) {
    console.error('getProductDisplayNameTranslations error:', error);
    return { success: false, error: 'Failed to fetch display_name_translations' };
  }
}

export async function getKrProductBasicInfo(krProductId: string) {
  try {
    const result = await db
      .select({
        displayName: products.displayName,
        meta: products.meta,
        productCode: products.productCode,
        displayPrice: products.displayPrice,
      })
      .from(products)
      .where(eq(products.id, krProductId))
      .limit(1);

    return {
      success: true,
      data: result[0] || null,
    };
  } catch (error) {
    console.error('getKrProductBasicInfo error:', error);
    return { success: false, error: 'Failed to fetch KR product basic info' };
  }
}

export async function getKrProductDescriptions(krProductId: string) {
  try {
    const result = await db
      .select({
        matter: productDescriptions.matter,
        manufacturingCountry: productDescriptions.manufacturingCountry,
        manufacturingCompany: productDescriptions.manufacturingCompany,
      })
      .from(productDescriptions)
      .where(eq(productDescriptions.productId, krProductId))
      .limit(1);

    return {
      success: true,
      data: result[0] || null,
    };
  } catch (error) {
    console.error('getKrProductDescriptions error:', error);
    return { success: false, error: 'Failed to fetch KR product descriptions' };
  }
}

export async function getKrProductShippingInfo(krProductId: string) {
  try {
    const result = await db
      .select()
      .from(productShippingInfo)
      .where(eq(productShippingInfo.productId, krProductId))
      .limit(1);

    return {
      success: true,
      data: result[0] || null,
    };
  } catch (error) {
    console.error('getKrProductShippingInfo error:', error);
    return { success: false, error: 'Failed to fetch KR product shipping info' };
  }
}

export async function getKrProductOptions(krProductId: string) {
  try {
    const options = await db.query.productOptions.findMany({
      where: eq(productOptions.productId, krProductId),
      with: {
        productOptionValues: true,
      },
      orderBy: [asc(productOptions.position)],
    });

    return {
      success: true,
      data: options,
    };
  } catch (error) {
    console.error('getKrProductOptions error:', error);
    return { success: false, error: 'Failed to fetch KR product options' };
  }
}

export async function getKrProductVariants(krProductId: string) {
  try {
    const variants = await db.select().from(productVariants).where(eq(productVariants.productId, krProductId));

    return {
      success: true,
      data: variants,
    };
  } catch (error) {
    console.error('getKrProductVariants error:', error);
    return { success: false, error: 'Failed to fetch KR product variants' };
  }
}

export async function getKrPairedProductData(krProductId: string) {
  try {
    const [basicInfoResult, descriptionsResult, shippingInfoResult, optionsResult, variantsResult, exchangeRateResult] =
      await Promise.all([
        getKrProductBasicInfo(krProductId),
        getKrProductDescriptions(krProductId),
        getKrProductShippingInfo(krProductId),
        getKrProductOptions(krProductId),
        getKrProductVariants(krProductId),
        exchangeRateService.getKRWtoVND(),
      ]);

    return {
      success: true,
      data: {
        basicInfo: basicInfoResult.success ? basicInfoResult.data : null,
        descriptions: descriptionsResult.success ? descriptionsResult.data : null,
        shippingInfo: shippingInfoResult.success ? shippingInfoResult.data : null,
        options: optionsResult.success ? optionsResult.data : null,
        variants: variantsResult.success ? variantsResult.data : null,
        exchangeRate: exchangeRateResult ? exchangeRateResult.rate : 18.5,
      },
    };
  } catch (error) {
    console.error('getKrPairedProductData error:', error);
    return { success: false, error: 'Failed to fetch KR paired product data' };
  }
}
