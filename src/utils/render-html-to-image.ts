/**
 * 에디터 HTML → 서버에서 Puppeteer 스크린샷 → 5MB 이하로 맞춘 뒤 products-tmp 업로드
 * (클라이언트 훅에서만 호출 — 내부적으로 API 라우트 사용)
 */

export type RenderedDescriptionImage = {
  url: string;
  width: number;
  height: number;
  format: "webp" | "jpeg";
};

export async function renderHTMLToImage(
  html: string,
  sellerId: string
): Promise<RenderedDescriptionImage> {
  const res = await fetch("/api/products/render-description", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ html, sellerId }),
  });

  const text = await res.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(text || `렌더 API 오류 (${res.status})`);
  }

  if (!res.ok) {
    const err = (data as { error?: string })?.error || text;
    throw new Error(typeof err === "string" ? err : "렌더 API 오류");
  }

  const out = data as Partial<RenderedDescriptionImage>;
  if (!out.url) {
    throw new Error("렌더 응답에 url이 없습니다.");
  }

  return {
    url: out.url,
    width: out.width ?? 0,
    height: out.height ?? 0,
    format: out.format === "webp" ? "webp" : "jpeg",
  };
}
