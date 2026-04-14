/**
 * product_descriptions.description_data 안의 렌더 청크 추출 (앱·관리자 공통)
 * - rendered_content가 배열이면 그대로 사용 (앱 스펙)
 * - 구버전: rendered_content.chunks, rendered_content 단일 객체, rendered_chunks
 */
export type RenderedDescriptionChunk = {
  index: number;
  url: string;
  width: number;
  height: number;
  format: "webp" | "jpeg";
};

function inferFormat(url: string, raw: Record<string, unknown>): "webp" | "jpeg" {
  if (raw.format === "jpeg") return "jpeg";
  const u = url.toLowerCase();
  if (u.includes(".jpg") || u.includes(".jpeg")) return "jpeg";
  return "webp";
}

function mapRawChunk(c: Record<string, unknown>, i: number): RenderedDescriptionChunk {
  const url = String(c.url ?? "");
  return {
    index: typeof c.index === "number" ? c.index : i,
    url,
    width: Number(c.width) || 0,
    height: Number(c.height) || 0,
    format: inferFormat(url, c),
  };
}

export function extractRenderedChunksFromDescriptionData(descriptionData: unknown): RenderedDescriptionChunk[] {
  if (!descriptionData || typeof descriptionData !== "object") return [];
  const data = descriptionData as Record<string, unknown>;
  const rc = data.rendered_content;

  if (Array.isArray(rc) && rc.length > 0) {
    return rc.map((item, i) => mapRawChunk(item as Record<string, unknown>, i));
  }

  const rcObj = rc as Record<string, unknown> | undefined;
  const nested = rcObj?.chunks;
  if (Array.isArray(nested) && nested.length > 0) {
    return nested.map((c, i) => mapRawChunk(c as Record<string, unknown>, i));
  }

  const top = data.rendered_chunks;
  if (Array.isArray(top) && top.length > 0) {
    return top.map((c, i) => mapRawChunk(c as Record<string, unknown>, i));
  }

  if (rcObj?.url) {
    return [
      {
        index: 0,
        url: String(rcObj.url),
        width: Number(rcObj.width) || 0,
        height: Number(rcObj.height) || 0,
        format: inferFormat(String(rcObj.url), rcObj),
      },
    ];
  }
  return [];
}

/** 폼/요약용: 첫 청크 URL·가로, 세로는 전체 합 */
export function summaryFromRenderedDescriptionData(descriptionData: unknown): {
  url: string;
  width: number;
  height: number;
} {
  const chunks = extractRenderedChunksFromDescriptionData(descriptionData);
  if (chunks.length === 0) {
    return { url: "", width: 0, height: 0 };
  }
  const totalH = chunks.reduce((s, c) => s + c.height, 0);
  return {
    url: chunks[0].url,
    width: chunks[0].width,
    height: totalH,
  };
}
