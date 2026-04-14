"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { sql } from "drizzle-orm";
import { normalizeRows } from "@/lib/normalize";
import { detectOptionType, mapOption, colorMap, sizeMap, materialMap } from "@/lib/i18n/optionMaps";
import { getMarketsForInspect, getProductIdsByMarkets } from "./inspect-detail-images";

export type { MarketForInspect } from "./inspect-detail-images";
export { getMarketsForInspect, getProductIdsByMarkets };

export type OptionInspectIssue = {
  code: string;
  message: string;
  severity: "error" | "warning";
  optionName?: string;
  optionValue?: string;
};

export type OptionInspectResult = {
  productId: string;
  productName: string;
  marketId: string;
  marketName: string;
  status: "ok" | "warning" | "error";
  issues: OptionInspectIssue[];
};

function containsKorean(text: string): boolean {
  return /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/.test(text);
}

type RawOptionValue = { valueId: string; value: string };
type RawOption = { optionId: string; optionName: string; values: RawOptionValue[] };

function inspectProductOptions(options: RawOption[]): OptionInspectIssue[] {
  const issues: OptionInspectIssue[] = [];

  for (const option of options) {
    // 1. 옵션 그룹명 한글 포함 여부
    if (containsKorean(option.optionName)) {
      issues.push({
        code: "OPTION_NAME_KR",
        message: `옵션 그룹명 "${option.optionName}"이(가) 한글 포함 (미번역)`,
        severity: "error",
        optionName: option.optionName,
      });
    }

    const optType = detectOptionType(option.optionName);

    for (const val of option.values) {
      if (!containsKorean(val.value)) continue;

      if (optType === null) {
        issues.push({
          code: "OPTION_TYPE_UNKNOWN",
          message: `"${option.optionName}" > "${val.value}": 한글이지만 옵션 타입(색상/사이즈/소재) 미감지`,
          severity: "warning",
          optionName: option.optionName,
          optionValue: val.value,
        });
      } else {
        const mapped = mapOption(val.value, optType);
        if (mapped === val.value) {
          issues.push({
            code: "OPTION_VALUE_UNMAPPED",
            message: `"${option.optionName}" > "${val.value}": 번역 매핑 없음 (수동 번역 필요)`,
            severity: "error",
            optionName: option.optionName,
            optionValue: val.value,
          });
        } else {
          issues.push({
            code: "OPTION_VALUE_KR",
            message: `"${option.optionName}" > "${val.value}" → 번역 필요: "${mapped}"`,
            severity: "error",
            optionName: option.optionName,
            optionValue: val.value,
          });
        }
      }
    }
  }

  return issues;
}

export async function inspectOptionTranslations(
  productIds: string[]
): Promise<OptionInspectResult[]> {
  await requirePermission("products", "read");

  if (productIds.length === 0) return [];

  const placeholders = sql.join(
    productIds.map((id) => sql`${id}`),
    sql`, `
  );

  // 상품 기본 정보 조회
  const productRows = normalizeRows<{
    product_id: string;
    product_name: string;
    market_id: string;
    market_name: string;
  }>(
    await db.execute(sql`
      SELECT
        p.id::text AS product_id,
        COALESCE(p.display_name, '') AS product_name,
        p.market_id::text AS market_id,
        COALESCE(m.en_name, p.market_id::text) AS market_name
      FROM products p
      LEFT JOIN markets m ON m.id = p.market_id
      WHERE p.id::text = ANY(ARRAY[${placeholders}])
        AND p.country = 'VN'
    `)
  );

  // 옵션 그룹 조회
  const optionRows = normalizeRows<{
    product_id: string;
    option_id: string;
    option_name: string;
  }>(
    await db.execute(sql`
      SELECT
        po.product_id::text AS product_id,
        po.id::text AS option_id,
        po.name AS option_name
      FROM product_options po
      WHERE po.product_id::text = ANY(ARRAY[${placeholders}])
      ORDER BY po.position ASC
    `)
  );

  // 옵션값 조회
  const valueRows = normalizeRows<{
    option_id: string;
    value_id: string;
    value: string;
  }>(
    await db.execute(sql`
      SELECT
        pov.option_id::text AS option_id,
        pov.id::text AS value_id,
        pov.value AS value
      FROM product_option_values pov
      WHERE pov.option_id IN (
        SELECT id FROM product_options
        WHERE product_id::text = ANY(ARRAY[${placeholders}])
      )
      ORDER BY pov.position ASC
    `)
  );

  // 옵션값을 option_id로 그룹핑
  const valuesByOptionId = new Map<string, RawOptionValue[]>();
  for (const row of valueRows) {
    if (!valuesByOptionId.has(row.option_id)) {
      valuesByOptionId.set(row.option_id, []);
    }
    valuesByOptionId.get(row.option_id)!.push({
      valueId: row.value_id,
      value: row.value,
    });
  }

  // 옵션을 product_id로 그룹핑
  const optionsByProductId = new Map<string, RawOption[]>();
  for (const row of optionRows) {
    if (!optionsByProductId.has(row.product_id)) {
      optionsByProductId.set(row.product_id, []);
    }
    optionsByProductId.get(row.product_id)!.push({
      optionId: row.option_id,
      optionName: row.option_name,
      values: valuesByOptionId.get(row.option_id) ?? [],
    });
  }

  // VN 상품만 결과 생성 (KR 등 다른 국적 상품은 제외)
  return productRows.map((productRow) => {
    const pid = productRow.product_id;
    const options = optionsByProductId.get(pid) ?? [];

    if (options.length === 0) {
      return {
        productId: pid,
        productName: productRow.product_name,
        marketId: productRow.market_id,
        marketName: productRow.market_name,
        status: "ok" as const,
        issues: [],
      };
    }

    const issues = inspectProductOptions(options);
    const hasError = issues.some((i) => i.severity === "error");
    const hasWarning = issues.some((i) => i.severity === "warning");
    const status = hasError ? "error" : hasWarning ? "warning" : "ok";

    return {
      productId: pid,
      productName: productRow.product_name,
      marketId: productRow.market_id,
      marketName: productRow.market_name,
      status,
      issues,
    };
  });
}

// ── KR 상품 옵션 이상 감지 (베트남어/영어로 바뀐 것 체크) ─────────────────────

// 알려진 VI/EN 옵션값 세트 (정적 매핑 테이블 값들)
// sizeMap은 KR키와 VN값이 동일한 항목(S→S, M→M, XL→XL 등)은 제외 — KR 상품에서도 그대로 쓰는 값
const KNOWN_VI_VALUES = new Set<string>([
  ...Object.values(colorMap),
  ...Object.entries(sizeMap)
    .filter(([kr, vi]) => kr !== vi && /[àáâãèéêìíòóôõùúýăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(vi))
    .map(([, vi]) => vi),
  ...Object.values(materialMap),
  // 공통 옵션명 번역값
  'Màu sắc', 'Màu', 'Kích thước', 'Cỡ', 'Chất liệu', 'Vật liệu',
  'Chất liệu vải', 'Tùy chọn', 'Lựa chọn',
]);

function looksTranslated(text: string): boolean {
  if (!text) return false;
  if (KNOWN_VI_VALUES.has(text)) return true;
  // 베트남어 특수문자 포함 여부 (ắ, ặ, ề, ổ, ọ, ỉ, ứ, ự 등)
  return /[àáâãèéêìíòóôõùúýăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(text);
}

export async function inspectKrOptionTranslations(
  productIds: string[]
): Promise<OptionInspectResult[]> {
  await requirePermission("products", "read");

  if (productIds.length === 0) return [];

  const placeholders = sql.join(
    productIds.map((id) => sql`${id}`),
    sql`, `
  );

  // KR 상품만 조회
  const productRows = normalizeRows<{
    product_id: string;
    product_name: string;
    market_id: string;
    market_name: string;
  }>(
    await db.execute(sql`
      SELECT
        p.id::text AS product_id,
        COALESCE(p.display_name, '') AS product_name,
        p.market_id::text AS market_id,
        COALESCE(m.en_name, p.market_id::text) AS market_name
      FROM products p
      LEFT JOIN markets m ON m.id = p.market_id
      WHERE p.id::text = ANY(ARRAY[${placeholders}])
        AND p.country = 'KR'
    `)
  );

  if (productRows.length === 0) return [];

  const krIds = productRows.map((r) => r.product_id);
  const krPlaceholders = sql.join(krIds.map((id) => sql`${id}`), sql`, `);

  const optionRows = normalizeRows<{
    product_id: string;
    option_id: string;
    option_name: string;
  }>(
    await db.execute(sql`
      SELECT po.product_id::text AS product_id, po.id::text AS option_id, po.name AS option_name
      FROM product_options po
      WHERE po.product_id::text = ANY(ARRAY[${krPlaceholders}])
      ORDER BY po.position ASC
    `)
  );

  const valueRows = normalizeRows<{ option_id: string; value: string }>(
    await db.execute(sql`
      SELECT pov.option_id::text AS option_id, pov.value AS value
      FROM product_option_values pov
      WHERE pov.option_id IN (
        SELECT id FROM product_options WHERE product_id::text = ANY(ARRAY[${krPlaceholders}])
      )
      ORDER BY pov.position ASC
    `)
  );

  const valuesByOptionId = new Map<string, string[]>();
  for (const row of valueRows) {
    if (!valuesByOptionId.has(row.option_id)) valuesByOptionId.set(row.option_id, []);
    valuesByOptionId.get(row.option_id)!.push(row.value);
  }

  const optionsByProductId = new Map<string, { optionName: string; values: string[] }[]>();
  for (const row of optionRows) {
    if (!optionsByProductId.has(row.product_id)) optionsByProductId.set(row.product_id, []);
    optionsByProductId.get(row.product_id)!.push({
      optionName: row.option_name,
      values: valuesByOptionId.get(row.option_id) ?? [],
    });
  }

  return productRows.map((row) => {
    const options = optionsByProductId.get(row.product_id) ?? [];
    const issues: OptionInspectIssue[] = [];

    for (const opt of options) {
      if (looksTranslated(opt.optionName)) {
        issues.push({
          code: "KR_OPTION_NAME_TRANSLATED",
          message: `KR 상품 옵션명 "${opt.optionName}"이 베트남어/영어로 바뀜`,
          severity: "error",
          optionName: opt.optionName,
        });
      }
      for (const val of opt.values) {
        if (looksTranslated(val)) {
          issues.push({
            code: "KR_OPTION_VALUE_TRANSLATED",
            message: `KR 상품 옵션값 "${val}" (옵션: ${opt.optionName})이 베트남어/영어로 바뀜`,
            severity: "error",
            optionName: opt.optionName,
            optionValue: val,
          });
        }
      }
    }

    const status = issues.length > 0 ? "error" : "ok";
    return {
      productId: row.product_id,
      productName: row.product_name,
      marketId: row.market_id,
      marketName: row.market_name,
      status,
      issues,
    };
  });
}
