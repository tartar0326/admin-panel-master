import { NextRequest } from "next/server";
import postgres from "postgres";

interface IntegrityIssue {
  display_name: string;
  product_id: string;
  variant_id: string | null;
  option_id: string | null;
  value_id: string | null;
}

interface ProductWithDescription {
  product_id: string;
  display_name: string;
  description_data: any;
}

// 기존 check-product-integrity.ts의 SQL 쿼리
const INTEGRITY_SQL = `
select p.display_name, p.id as product_id, pv.id as variant_id, po.id as option_id, pov.id as value_id
from products p
         left join product_variants pv on pv.product_id = p.id
         left join product_variant_options pvo on pvo.variant_id = pv.id
         left join product_option_values pov on pov.id = pvo.value_id
         left join product_options po on po.id = pov.option_id and po.product_id = p.id
where pv.id is null
   or po.id is null
   or pov.id is null
`;

// 상세정보 이미지 검사를 위한 SQL 쿼리
const IMAGE_STATUS_SQL = `
SELECT 
  p.id as product_id,
  p.display_name,
  pd.description_data
FROM products p
LEFT JOIN product_descriptions pd ON pd.product_id = p.id
WHERE p.is_active = true
`;

function hasRenderedDetailImage(langData: Record<string, unknown>): boolean {
  const rc = langData.rendered_content;
  if (Array.isArray(rc) && rc.length > 0 && rc.some((x: { url?: string }) => Boolean(x?.url))) {
    return true;
  }
  if (rc && typeof rc === "object" && !Array.isArray(rc) && (rc as { url?: string }).url) {
    return true;
  }
  return false;
}

function hasDetailImagesInLangBlock(langData: Record<string, unknown>): boolean {
  if (hasRenderedDetailImage(langData)) return true;
  if (langData.content && typeof langData.content === "string") {
    return /<img[^>]+src="[^">]+"/i.test(langData.content);
  }
  return false;
}

// 상품의 상세정보 이미지 존재 여부 확인
function checkDescriptionImages(descriptionData: any): boolean {
  if (!descriptionData) return false;

  // product_descriptions.description_data 한 행(평면: content + rendered_content)
  if (
    typeof descriptionData === "object" &&
    !Array.isArray(descriptionData) &&
    ("content" in descriptionData || "rendered_content" in descriptionData)
  ) {
    return hasDetailImagesInLangBlock(descriptionData as Record<string, unknown>);
  }

  const languages = ["ko", "en", "vi"];
  for (const lang of languages) {
    const langData = descriptionData[lang];
    if (!langData || typeof langData !== "object") continue;
    if (hasDetailImagesInLangBlock(langData as Record<string, unknown>)) return true;
  }

  return false;
}

// 모든 상품의 이미지 상태 검사
async function checkProductImages(sql: postgres.Sql): Promise<Record<string, boolean>> {
  const products = await sql.unsafe(IMAGE_STATUS_SQL) as ProductWithDescription[];
  const imageStatusMap: Record<string, boolean> = {};
  
  for (const product of products) {
    const hasDetailImages = checkDescriptionImages(product.description_data);
    imageStatusMap[product.product_id] = hasDetailImages;
  }
  
  return imageStatusMap;
}

export async function GET(request: NextRequest) {
  let sql: postgres.Sql | null = null;
  
  try {
    // postgres 클라이언트 생성
    sql = postgres(process.env.DATABASE_URL!, { max: 1 });
    
    // 무결성 검사 쿼리 실행
    const integrityIssues = await sql.unsafe(INTEGRITY_SQL);
    const issues = integrityIssues as unknown as IntegrityIssue[];
    
    // 상품 ID별로 문제 여부를 매핑
    const problemProductIds = new Set(
      issues.map(issue => issue.product_id)
    );

    // 상세정보 이미지 상태 검사 실행
    const imageStatusMap = await checkProductImages(sql);

    return Response.json({
      problemProductIds: Array.from(problemProductIds),
      imageStatusMap: imageStatusMap, // 상품별 이미지 상태 추가
      totalIssues: issues.length,
      issues: issues,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error("무결성 검사 API 오류:", error);
    return Response.json({ error: "서버 오류" }, { status: 500 });
  } finally {
    // 연결 정리
    if (sql) {
      await sql.end();
    }
  }
}