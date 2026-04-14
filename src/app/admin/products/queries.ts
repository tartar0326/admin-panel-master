"use server";

import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";

/**
 * description_data 내부의 products-tmp 이미지 URL을 products로 변경
 */
function updateDescriptionDataImages(descriptionData: any): any {
  if (!descriptionData) return descriptionData;

  // description_data가 문자열인 경우 JSON 파싱
  let data = descriptionData;
  if (typeof descriptionData === "string") {
    try {
      data = JSON.parse(descriptionData);
    } catch {
      return descriptionData;
    }
  }

  // 객체나 배열인 경우 재귀적으로 처리
  if (Array.isArray(data)) {
    return data.map((item) => updateDescriptionDataImages(item));
  } else if (typeof data === "object" && data !== null) {
    const updated: any = {};
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === "string" && value.includes("products-tmp")) {
        // products-tmp를 products로 변경
        updated[key] = value.replace(/\/products-tmp\//g, "/products/");
      } else if (typeof value === "object") {
        // 중첩된 객체나 배열인 경우 재귀 처리
        updated[key] = updateDescriptionDataImages(value);
      } else {
        updated[key] = value;
      }
    }
    return updated;
  }

  return data;
}

/**
 * 모든 상품 목록 조회 (마켓 정보 포함) - 목록용 최적화
 */
export async function getAllProducts() {
  await requirePermission("products", "read");
  try {
    // raw SQL을 사용하여 실제 DB 구조에 맞게 조회
    // 목록 표시에 필요한 최소한의 데이터만 조회 (성능 최적화)
    const result = await db.execute(sql`
      SELECT 
        p.id::text as id,
        p.market_id::text as market_id,
        p.display_name as name,
        p.display_name_translations,
        p.is_active,
        p.is_published,
        p.created_at,
        p.updated_at,
        m.id::text as market_id_from_market,
        m.tag as market_tag,
        m.descriptions as market_descriptions,
        m.country as market_country,
        m.is_active as market_is_active
      FROM products p
      LEFT JOIN markets m ON m.id::text = p.market_id::text
      ORDER BY p.created_at DESC
    `);

    // result가 배열인 경우와 객체인 경우 모두 처리
    let productsData: any[] = [];
    if (Array.isArray(result)) {
      productsData = result;
    } else if (result && typeof result === "object" && "rows" in result) {
      productsData = (result as any).rows || [];
    } else if (result && typeof result === "object") {
      productsData = [result];
    }

    // 결과 포맷팅 (목록용 - 상세 데이터 제외)
    return productsData.map((product: any) => {
      const market = product.market_id_from_market
        ? {
            id: product.market_id_from_market,
            tag: product.market_tag,
            descriptions: product.market_descriptions,
            country: product.market_country,
            is_active: product.market_is_active,
          }
        : null;

      // market 관련 필드 제거
      const {
        market_id_from_market,
        market_tag,
        market_descriptions,
        market_country,
        market_is_active,
        ...productData
      } = product;

      return {
        ...productData,
        description: null, // 목록에서는 상세 설명 불필요
        descriptions: {
          ko: null,
          en: null,
          vi: null,
        },
        description_data: null, // 목록에서는 상세 데이터 불필요
        markets: market,
      };
    });
  } catch (error: any) {
    console.error("상품 목록 조회 오류:", error);
    console.error("오류 상세:", error.message);
    console.error("오류 스택:", error.stack);
    return [];
  }
}

/**
 * 특정 마켓의 상품 목록 조회
 */
export async function getProductsByMarketId(marketId: string) {
  await requirePermission("products", "read");
  try {
    // raw SQL을 사용하여 실제 DB 구조에 맞게 조회
    // market_id가 bigint일 수도 있으므로 텍스트로 비교
    const result = await db.execute(sql`
      SELECT
        p.id::text as id,
        p.market_id::text as market_id,
        p.display_name as name,
        p.display_name_translations,
        p.product_code,
        p.is_active,
        p.is_published,
        p.created_at,
        p.updated_at,
        COALESCE((SELECT SUM(pv.stock) FROM product_variants pv WHERE pv.product_id = p.id), 0) as total_stock,
        m.id::text as market_id_from_market,
        m.tag as market_tag,
        m.descriptions as market_descriptions,
        m.country as market_country,
        m.is_active as market_is_active
      FROM products p
      LEFT JOIN markets m ON m.id::text = p.market_id::text
      WHERE p.market_id::text = ${marketId}
      ORDER BY p.created_at DESC
    `);

    // result가 배열인 경우와 객체인 경우 모두 처리
    let productsData: any[] = [];
    if (Array.isArray(result)) {
      productsData = result;
    } else if (result && typeof result === "object" && "rows" in result) {
      productsData = (result as any).rows || [];
    } else if (result && typeof result === "object") {
      productsData = [result];
    }

    // 결과 포맷팅
    return productsData.map((product: any) => {
      const market = product.market_id_from_market
        ? {
            id: product.market_id_from_market,
            tag: product.market_tag,
            descriptions: product.market_descriptions,
            country: product.market_country,
            is_active: product.market_is_active,
          }
        : null;

      // market 관련 필드 제거
      const {
        market_id_from_market,
        market_tag,
        market_descriptions,
        market_country,
        market_is_active,
        ...productData
      } = product;

      return {
        ...productData,
        description: null, // 목록에서는 상세 설명 불필요
        descriptions: {
          ko: null,
          en: null,
          vi: null,
        },
        description_data: null, // 목록에서는 상세 데이터 불필요
        markets: market,
      };
    });
  } catch (error: any) {
    console.error("마켓별 상품 목록 조회 오류:", error);
    console.error("오류 상세:", error.message);
    console.error("오류 스택:", error.stack);
    return [];
  }
}

/**
 * 특정 상품 상세 정보 조회 (모든 관련 테이블 포함)
 */
export async function getProductById(productId: string) {
  await requirePermission("products", "read");
  try {
    // 기본 상품 정보와 모든 관련 테이블 조회
    const result = await db.execute(sql`
      SELECT 
        -- 기본 상품 정보
        p.id::text as id,
        p.market_id::text as market_id,
        p.display_name as name,
        p.display_name_translations,
        p.product_code,
        p.display_price,
        p.currency,
        p.discount,
        p.discount_is_percentage,
        p.thumbnail_image,
        p.images,
        p.is_active,
        p.is_published,
        p.country as product_country,
        p.meta as product_meta,
        p.created_at,
        p.updated_at,
        
        -- 마켓 정보
        m.id::text as market_id_from_market,
        m.tag as market_tag,
        m.descriptions as market_descriptions,
        m.country as market_country,
        m.is_active as market_is_active,
        
        -- 상품 설명 (다국어)
        (SELECT description_data FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'ko' LIMIT 1) as description_data_ko,
        (SELECT description_data FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'en' LIMIT 1) as description_data_en,
        (SELECT description_data FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'vi' LIMIT 1) as description_data_vi,
        (SELECT matter FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'ko' LIMIT 1) as matter_ko,
        (SELECT matter FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'en' LIMIT 1) as matter_en,
        (SELECT matter FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'vi' LIMIT 1) as matter_vi,
        (SELECT manufacturing_company FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'ko' LIMIT 1) as manufacturing_company_ko,
        (SELECT manufacturing_company FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'en' LIMIT 1) as manufacturing_company_en,
        (SELECT manufacturing_company FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'vi' LIMIT 1) as manufacturing_company_vi,
        (SELECT manufacturing_country FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'ko' LIMIT 1) as manufacturing_country_ko,
        (SELECT manufacturing_country FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'en' LIMIT 1) as manufacturing_country_en,
        (SELECT manufacturing_country FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'vi' LIMIT 1) as manufacturing_country_vi,
        (SELECT warranty_options FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'ko' LIMIT 1) as warranty_options_ko,
        (SELECT warranty_options FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'en' LIMIT 1) as warranty_options_en,
        (SELECT warranty_options FROM product_descriptions pd WHERE pd.product_id = p.id AND pd.language = 'vi' LIMIT 1) as warranty_options_vi,
        
        -- 배송 정보
        psi.cost as shipping_cost,
        psi.return_cost as return_cost,
        psi.suburb_extra_cost,
        psi.free_above,
        psi.shipping_days,
        psi.company_id as shipping_company_id,
        psi.market_address as shipping_market_address,
        psi.return_policy,
        psi.is_international,
        
        -- 택배사 정보
        sc.name as shipping_company_name,
        
        -- 출고지 정보
        ma.address as market_address_full,
        ma.display_name as market_address_name
        
      FROM products p
      LEFT JOIN markets m ON m.id = p.market_id
      LEFT JOIN product_shipping_info psi ON psi.product_id = p.id
      LEFT JOIN shipping_companies sc ON sc.id = psi.company_id
      LEFT JOIN market_address ma ON ma.id = psi.market_address
      WHERE p.id::text = ${productId} AND p.is_deleted = false
      LIMIT 1
    `);

    // result가 배열인 경우와 객체인 경우 모두 처리
    let productData: any = null;
    if (Array.isArray(result)) {
      productData = result[0];
    } else if (result && typeof result === "object" && "rows" in result) {
      productData = (result as any).rows?.[0];
    } else if (result && typeof result === "object") {
      productData = result;
    }

    if (!productData) {
      return null;
    }

    const market = productData.market_id_from_market
      ? {
          id: productData.market_id_from_market,
          tag: productData.market_tag,
          descriptions: productData.market_descriptions,
          country: productData.market_country,
          is_active: productData.market_is_active,
        }
      : null;

    // market 관련 필드 제거
    const {
      market_id_from_market,
      market_tag,
      market_descriptions,
      market_country,
      market_is_active,
      ...product
    } = productData;

    // 모든 필드 분리 및 정리
    const {
      description_data_ko,
      description_data_en,
      description_data_vi,
      matter_ko,
      matter_en,
      matter_vi,
      manufacturing_company_ko,
      manufacturing_company_en,
      manufacturing_company_vi,
      manufacturing_country_ko,
      manufacturing_country_en,
      manufacturing_country_vi,
      warranty_options_ko,
      warranty_options_en,
      warranty_options_vi,
      shipping_cost,
      return_cost,
      suburb_extra_cost,
      free_above,
      shipping_days,
      shipping_company_id,
      shipping_market_address,
      return_policy,
      is_international,
      shipping_company_name,
      market_address_full,
      market_address_name,
      ...restProduct
    } = product;

    // description_data 내부의 이미지 URL 업데이트
    const updatedDescriptionData = {
      ko: updateDescriptionDataImages(description_data_ko),
      en: updateDescriptionDataImages(description_data_en),
      vi: updateDescriptionDataImages(description_data_vi),
    };

    // description_data에서 텍스트 설명 추출 (있는 경우)
    const extractTextFromData = (data: any): string => {
      if (!data) return "";
      if (typeof data === "string") return data;
      if (typeof data === "object") {
        return data.description || data.text || data.content || "";
      }
      return "";
    };

    // 가격 계산 로직
    const calculateFinalPrice = (price: number, discount: number, isPercentage: boolean) => {
      if (!price || !discount) return price;
      if (isPercentage) {
        return price * (1 - discount / 100);
      } else {
        return Math.max(0, price - discount);
      }
    };

    const finalPrice = calculateFinalPrice(
      restProduct.display_price || 0,
      restProduct.discount || 0,
      restProduct.discount_is_percentage || false
    );

    const description = extractTextFromData(description_data_ko) || 
                       extractTextFromData(description_data_en) || 
                       extractTextFromData(description_data_vi) || null;

    return {
      ...restProduct,
      // 기본 정보
      description,
      final_price: finalPrice,
      
      // 다국어 설명
      descriptions: {
        ko: extractTextFromData(description_data_ko),
        en: extractTextFromData(description_data_en),
        vi: extractTextFromData(description_data_vi),
      },
      description_data: updatedDescriptionData,
      
      // 상세 정보 (다국어)
      matter: {
        ko: matter_ko || "",
        en: matter_en || "",
        vi: matter_vi || "",
      },
      manufacturing_company: {
        ko: manufacturing_company_ko || "",
        en: manufacturing_company_en || "",
        vi: manufacturing_company_vi || "",
      },
      manufacturing_country: {
        ko: manufacturing_country_ko || "",
        en: manufacturing_country_en || "",
        vi: manufacturing_country_vi || "",
      },
      warranty_options: {
        ko: warranty_options_ko || "",
        en: warranty_options_en || "",
        vi: warranty_options_vi || "",
      },
      
      // 배송 정보
      shipping_info: {
        cost: shipping_cost || 0,
        return_cost: return_cost || 0,
        suburb_extra_cost: suburb_extra_cost || 0,
        free_above: free_above || 0,
        shipping_days: shipping_days || "",
        company_id: shipping_company_id,
        company_name: shipping_company_name || "",
        market_address: shipping_market_address,
        market_address_name: market_address_name || "",
        market_address_full: market_address_full || "",
        return_policy: return_policy || "",
        is_international: is_international || false,
      },
      
      // 마켓 정보
      markets: market,
    };
  } catch (error: any) {
    console.error("상품 상세 조회 실패:", error);
    console.error("오류 상세:", error.message);
    return null;
  }
}

/**
 * 상품 옵션 정보 조회
 */
export async function getProductOptions(productId: string) {
  await requirePermission("products", "read");
  try {
    const result = await db.execute(sql`
      SELECT 
        po.id::text as option_id,
        po.type as option_type,
        po.name as option_name,
        po.position as option_position,
        pov.id::text as value_id,
        pov.value as option_value,
        pov.position as value_position,
        pov.meta as value_meta
      FROM product_options po
      LEFT JOIN product_option_values pov ON pov.option_id = po.id
      WHERE po.product_id::text = ${productId}
      ORDER BY po.position ASC, pov.position ASC
    `);

    let optionsData: any[] = [];
    if (Array.isArray(result)) {
      optionsData = result;
    } else if (result && typeof result === "object" && "rows" in result) {
      optionsData = (result as any).rows || [];
    }

    // 옵션 그룹별로 정리
    const optionsMap: Record<string, any> = {};
    
    optionsData.forEach((row) => {
      if (!optionsMap[row.option_id]) {
        optionsMap[row.option_id] = {
          id: row.option_id,
          type: row.option_type,
          name: row.option_name,
          position: row.option_position,
          values: []
        };
      }
      
      if (row.value_id) {
        optionsMap[row.option_id].values.push({
          id: row.value_id,
          value: row.option_value,
          position: row.value_position,
          meta: row.value_meta
        });
      }
    });

    return Object.values(optionsMap);
  } catch (error: any) {
    console.error("상품 옵션 조회 실패:", error);
    return [];
  }
}

/**
 * 상품 변형(재고) 정보 조회
 */
export async function getProductVariants(productId: string) {
  await requirePermission("products", "read");
  try {
    const result = await db.execute(sql`
      SELECT 
        pv.id::text as variant_id,
        pv.sku,
        pv.price_modifier,
        pv.stock,
        pv.is_active as variant_is_active,
        pv.is_published as variant_is_published,
        pv.meta as variant_meta,
        pv.created_at as variant_created_at,
        pv.updated_at as variant_updated_at,
        
        -- 옵션 조합 정보
        STRING_AGG(
          CONCAT(po.name, ': ', pov.value), 
          ', ' 
          ORDER BY po.position ASC, pov.position ASC
        ) as option_combination,
        
        -- JSON 형태의 옵션 정보
        JSON_AGG(
          JSON_BUILD_OBJECT(
            'option_id', po.id::text,
            'option_name', po.name,
            'option_type', po.type,
            'value_id', pov.id::text,
            'value', pov.value
          )
          ORDER BY po.position ASC, pov.position ASC
        ) as options_detail
        
      FROM product_variants pv
      LEFT JOIN product_variant_options pvo ON pvo.variant_id = pv.id
      LEFT JOIN product_option_values pov ON pov.id = pvo.value_id
      LEFT JOIN product_options po ON po.id = pov.option_id
      WHERE pv.product_id::text = ${productId}
      GROUP BY pv.id, pv.sku, pv.price_modifier, pv.stock, pv.is_active, pv.is_published, pv.meta, pv.created_at, pv.updated_at
      ORDER BY pv.created_at ASC
    `);

    let variantsData: any[] = [];
    if (Array.isArray(result)) {
      variantsData = result;
    } else if (result && typeof result === "object" && "rows" in result) {
      variantsData = (result as any).rows || [];
    }

    return variantsData.map((variant) => ({
      id: variant.variant_id,
      sku: variant.sku || "",
      price_modifier: variant.price_modifier || 0,
      stock: variant.stock || 0,
      is_active: variant.variant_is_active || false,
      is_published: variant.variant_is_published || false,
      meta: variant.variant_meta || {},
      created_at: variant.variant_created_at,
      updated_at: variant.variant_updated_at,
      option_combination: variant.option_combination || "",
      options_detail: variant.options_detail || []
    }));
  } catch (error: any) {
    console.error("상품 변형 조회 실패:", error);
    return [];
  }
}

/**
 * 상품 카테고리 정보 조회
 */
export async function getProductCategories(productId: string) {
  await requirePermission("products", "read");
  try {
    const result = await db.execute(sql`
      SELECT 
        c.id::text as category_id,
        c.tag as category_name,
        c.parent::text as parent_id,
        c.level,
        c.sort_order,
        c.is_active as category_is_active
      FROM product_categories pc
      LEFT JOIN categories c ON c.id = pc.category_id
      WHERE pc.product_id::text = ${productId}
      ORDER BY c.level ASC, c.sort_order ASC
    `);

    let categoriesData: any[] = [];
    if (Array.isArray(result)) {
      categoriesData = result;
    } else if (result && typeof result === "object" && "rows" in result) {
      categoriesData = (result as any).rows || [];
    }

    return categoriesData.map((category) => ({
      id: category.category_id,
      name: category.category_name,
      parent_id: category.parent_id,
      level: category.level,
      sort_order: category.sort_order,
      is_active: category.category_is_active
    }));
  } catch (error: any) {
    console.error("상품 카테고리 조회 실패:", error);
    return [];
  }
}