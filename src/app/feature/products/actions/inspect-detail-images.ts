"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { sql } from "drizzle-orm";
import { normalizeRows } from "@/lib/normalize";
import {
  DETAIL_IMAGE_CONTENT_WIDTH_PX,
} from "@/constants/detail-image-width";

export type InspectIssue = {
  code: string;
  message: string;
  severity: "error" | "warning";
  chunkIndex?: number;
};

export type InspectResult = {
  productId: string;
  marketId: string;
  marketName: string;
  status: "ok" | "warning" | "error";
  issues: InspectIssue[];
  chunkCount: number;
  rawDescriptionData: unknown;
};

export type MarketForInspect = {
  id: string;
  enName: string;
};

const ALT_PATTERN = /^detail_\d{3}$/;

function inspectDescriptionData(data: Record<string, unknown>): InspectIssue[] {
  const issues: InspectIssue[] = [];

  // 1. content(HTML) 검사 (비어있어도 warning 처리)
  const content = data.content;
  if (content != null && String(content).trim() === "<p></p>") {
    issues.push({
      code: "EMPTY_CONTENT",
      message: "content(HTML)이 비어있음 (<p></p>)",
      severity: "warning",
    });
  }

  // 2. rendered_content 검증 (이미지 청크)
  const rendered = data.rendered_content;
  if (rendered == null) {
    issues.push({
      code: "MISSING_RENDERED",
      message: "rendered_content 필드가 없음",
      severity: "error",
    });
    return issues;
  }

  // 배열이든 단일 객체든 처리할 수 있도록 정규화
  const chunks = Array.isArray(rendered) ? rendered : [rendered];

  if (chunks.length === 0) {
    issues.push({
      code: "EMPTY_RENDERED",
      message: "rendered_content가 비어있음 (이미지 없음)",
      severity: "warning",
    });
    return issues;
  }

  chunks.forEach((chunkRaw, i) => {
    const chunk = chunkRaw as Record<string, unknown>;
    const prefix = chunks.length > 1 ? `청크 #${i + 1}: ` : "";

    // URL 유무 확인
    if (!chunk.url || String(chunk.url).trim() === "") {
      issues.push({
        code: "EMPTY_URL",
        message: `${prefix}url이 비어있음`,
        severity: "error",
        chunkIndex: i,
      });
    }

    // 너비 검사 (1400px 권장) - 숫자가 아닌 기호 등 제거 후 파싱
    const wRaw = String(chunk.width ?? "").replace(/[^0-9.-]/g, "");
    const w = wRaw === "" ? NaN : Number(wRaw);
    if (isNaN(w) || w !== DETAIL_IMAGE_CONTENT_WIDTH_PX) {
      issues.push({
        code: "WRONG_WIDTH",
        message: `${prefix}width=${chunk.width} (기대값 ${DETAIL_IMAGE_CONTENT_WIDTH_PX})`,
        severity: "warning",
        chunkIndex: i,
      });
    }

    // 높이 검사 (상한 4000px) - 매우 엄격하게 체크
    const hRaw = String(chunk.height ?? "").replace(/[^0-9.-]/g, "");
    const h = hRaw === "" ? NaN : Number(hRaw);
    
    if (isNaN(h) || h > 4000) {
      issues.push({
        code: "CHUNK_TOO_TALL",
        message: `${prefix}height=${chunk.height} (최대 4000 제한 초과)`,
        severity: "error",
        chunkIndex: i,
      });
    }

    // Alt 텍스트 형식 검사 (권장 사항)
    const alt = String(chunk.alt ?? "");
    if (!ALT_PATTERN.test(alt)) {
      issues.push({
        code: "WRONG_ALT",
        message: `${prefix}alt="${alt}" (권장 형식: detail_NNN)`,
        severity: "warning",
        chunkIndex: i,
      });
    }
  });

  return issues;
}

export async function getMarketsForInspect(): Promise<MarketForInspect[]> {
  await requirePermission("products", "read");

  const rows = normalizeRows<{ id: string; en_name: string }>(
    await db.execute(sql`
      SELECT id::text as id, COALESCE(en_name, id::text) as en_name
      FROM markets
      ORDER BY en_name
    `)
  );

  return rows.map((r) => ({ id: r.id, enName: r.en_name }));
}

export async function getProductIdsByMarkets(marketIds: string[]): Promise<string[]> {
  await requirePermission("products", "read");

  if (marketIds.length === 0) return [];

  const placeholders = sql.join(marketIds.map((id) => sql`${id}`), sql`, `);
  const rows = normalizeRows<{ id: string }>(
    await db.execute(sql`
      SELECT id::text as id
      FROM products
      WHERE market_id::text = ANY(ARRAY[${placeholders}])
    `)
  );

  return rows.map((r) => r.id);
}

export async function inspectDetailImages(productIds: string[]): Promise<InspectResult[]> {
  await requirePermission("products", "read");

  if (productIds.length === 0) return [];

  const rows = normalizeRows<{
    product_id: string;
    market_id: string;
    en_name: string;
    description_data: unknown;
  }>(
    await db.execute(sql`
      SELECT
        p.id::text AS product_id,
        p.market_id::text AS market_id,
        COALESCE(m.en_name, p.market_id::text) AS en_name,
        pd.description_data
      FROM products p
      LEFT JOIN product_descriptions pd ON pd.product_id = p.id
      LEFT JOIN markets m ON m.id = p.market_id
      WHERE p.id::text = ANY(ARRAY[${sql.join(productIds.map((id) => sql`${id}`), sql`, `)}])
    `)
  );

  const resultMap = new Map<string, InspectResult>();
  for (const row of rows) {
    const pid = row.product_id;
    const descDataRaw = row.description_data;

    let descData: Record<string, unknown> | null = null;
    if (typeof descDataRaw === "string") {
      try {
        descData = JSON.parse(descDataRaw);
      } catch {
        descData = null;
      }
    } else if (descDataRaw && typeof descDataRaw === "object") {
      descData = descDataRaw as Record<string, unknown>;
    }

    if (!descData) {
      resultMap.set(pid, {
        productId: pid,
        marketId: row.market_id ?? "",
        marketName: row.en_name ?? row.market_id ?? "",
        status: "error",
        issues: [
          {
            code: "MISSING_DATA",
            message: "description_data가 없거나 올바른 JSON이 아님",
            severity: "error",
          },
        ],
        chunkCount: 0,
        rawDescriptionData: descDataRaw,
      });
      continue;
    }

    const issues = inspectDescriptionData(descData);
    const hasError = issues.some((i) => i.severity === "error");
    const hasWarning = issues.some((i) => i.severity === "warning");
    const status = hasError ? "error" : hasWarning ? "warning" : "ok";

    const rendered = descData.rendered_content;
    const chunkCount = Array.isArray(rendered) ? rendered.length : (rendered ? 1 : 0);

    resultMap.set(pid, {
      productId: pid,
      marketId: row.market_id ?? "",
      marketName: row.en_name ?? row.market_id ?? "",
      status,
      issues,
      chunkCount,
      rawDescriptionData: issues.length > 0 ? descData : null,
    });
  }

  return productIds.map((pid) => {
    if (resultMap.has(pid)) return resultMap.get(pid)!;
    return {
      productId: pid,
      marketId: "",
      marketName: "알 수 없음",
      status: "error",
      issues: [
        {
          code: "MISSING_ROW",
          message: "상품 또는 설명 데이터가 존재하지 않음",
          severity: "error",
        },
      ],
      chunkCount: 0,
      rawDescriptionData: null,
    };
  });
}
