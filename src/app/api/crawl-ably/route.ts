import { NextResponse } from "next/server";
import type { Browser } from "puppeteer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

export interface AblyCrawledProduct {
  sno: string;
  name: string;
  brand: string;
  price: number;
  consumerPrice: number;
  discountRate: number;
  coverImages: string[];
  detailImageUrls: string[];
  options: { name: string; values: string[] }[];
  category: string;
}

// ── Puppeteer 브라우저 ──────────────────────────────────────────────

let browserInstance: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (browserInstance?.connected) return browserInstance;
  const puppeteer = await import("puppeteer");
  browserInstance = await puppeteer.default.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });
  return browserInstance;
}

/** Puppeteer로 에이블리 접속 → anonymous token 획득 */
async function getAblyToken(): Promise<string | null> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Mobile Safari/537.36");
    await page.setViewport({ width: 412, height: 915 });
    await page.goto("https://m.a-bly.com", { waitUntil: "networkidle2", timeout: 30000 });
    const cookies = await page.cookies();
    return cookies.find((c) => c.name === "ably-anonymous-token")?.value ?? null;
  } finally {
    await page.close();
  }
}

// ── API 기반 크롤링 ─────────────────────────────────────────────────

function apiHeaders(token: string): Record<string, string> {
  return { "X-Anonymous-Token": token, Accept: "application/json", "User-Agent": "Mozilla/5.0" };
}

/** API로 단일 상품 크롤링 */
async function crawlProductByApi(sno: string, token: string): Promise<AblyCrawledProduct | null> {
  try {
    const headers = apiHeaders(token);

    // 상품 기본 정보 + detail_html
    const res = await fetch(`https://api.a-bly.com/api/v2/goods/${sno}`, {
      headers, signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    const { goods } = await res.json();
    if (!goods) return null;

    const name: string = goods.name ?? "";
    const brand: string = goods.market?.name ?? "";
    const price: number = goods.price ?? 0;
    const originalPrice: number = goods.linked_option?.original_price ?? 0;
    const consumerPrice = originalPrice > price ? originalPrice : price;
    const discountRate: number = goods.discount_rate ?? 0;
    const coverImages: string[] = Array.isArray(goods.cover_images) ? goods.cover_images : [];
    const category: string = goods.standard_category?.name ?? "";

    // 상세 이미지 (GOODS_INFORMATION만)
    const detailImageUrls: string[] = [];
    const dhtml: string = goods.detail_html ?? "";
    const seen = new Set<string>();
    const imgRegex = /<img[^>]+src=["']([^"']+)["']/gi;
    let im: RegExpExecArray | null;
    while ((im = imgRegex.exec(dhtml)) !== null) {
      if (!seen.has(im[1]) && im[1].includes("GOODS_INFORMATION")) {
        seen.add(im[1]);
        detailImageUrls.push(im[1]);
      }
    }

    // 옵션: brief API로 구조 파악 + depth별 API로 값 수집
    const options: { name: string; values: string[] }[] = [];
    try {
      // brief로 옵션 이름/구조 확인
      const briefRes = await fetch(`https://api.a-bly.com/api/v2/goods/${sno}/options/brief`, {
        headers, signal: AbortSignal.timeout(10000),
      });
      const brief = briefRes.ok ? await briefRes.json() : null;
      const optionNames: string[] = brief?.option_names ?? goods.option_names ?? [];
      const linkedOptionValues: string[] = goods.linked_option?.option_names ?? [];
      if (optionNames.length >= 2) {
        console.log(`[crawl-ably] ${sno} 옵션구조: ${optionNames.join("/")} | linked: ${linkedOptionValues.join("/")}`);
      }

      // depth 1 값 가져오기
      const d1Res = await fetch(`https://api.a-bly.com/api/v2/goods/${sno}/options`, {
        headers, signal: AbortSignal.timeout(10000),
      });
      const d1 = d1Res.ok ? await d1Res.json() : null;

      if (d1?.name && d1.option_components?.length > 0) {
        options.push({ name: d1.name, values: d1.option_components.map((c: any) => c.name) });

        // depth 2 시도 — 모든 색상의 하위 사이즈를 순회해서 전체 값 수집
        if (optionNames.length >= 2) {
          const d2ValueSet = new Set<string>();

          for (const comp of d1.option_components) {
            try {
              const d2Res = await fetch(
                `https://api.a-bly.com/api/v2/goods/${sno}/options?depth=2&parent_option_component_sno=${comp.sno}`,
                { headers, signal: AbortSignal.timeout(5000) }
              );
              const d2 = d2Res.ok ? await d2Res.json() : null;
              for (const c of d2?.option_components ?? []) {
                d2ValueSet.add(c.name);
              }
            } catch { /* ignore */ }
          }

          // API에서 못 가져오면 linked_option fallback
          if (d2ValueSet.size === 0) {
            d2ValueSet.add(linkedOptionValues[1] ?? "F");
          }

          // "선택안함"/"선택없음" → "F" 치환
          const d2Values = [...d2ValueSet].map((v) =>
            /^선택(안함|없음)$/.test(v) ? "F" : v
          );

          options.push({ name: optionNames[1], values: d2Values });
        }

        // depth 3 (있으면)
        if (optionNames.length >= 3 && options.length < 3) {
          let val = linkedOptionValues[2] ?? "F";
          if (/^선택(안함|없음)$/.test(val)) val = "F";
          options.push({ name: optionNames[2], values: [val] });
        }
      } else if (optionNames.length > 0) {
        // depth 1도 비어있으면 linked_option 기반 fallback
        optionNames.forEach((name, i) => {
          let val = linkedOptionValues[i] ?? "F";
          if (/^선택(안함|없음)$/.test(val)) val = "F";
          options.push({ name, values: [val] });
        });
      }
    } catch { /* ignore */ }

    const optSummary = options.map((o) => `${o.name}(${o.values.length})`).join(", ");
    console.log(`[crawl-ably] ${sno}: ${name.substring(0, 30)} | ${price}/${consumerPrice}원 | covers:${coverImages.length} details:${detailImageUrls.length} | ${optSummary || "옵션없음"}`);

    return { sno, name, brand, price, consumerPrice, discountRate, coverImages, detailImageUrls, options, category };
  } catch (err) {
    console.error(`[crawl-ably] ${sno} 실패:`, err instanceof Error ? err.message : err);
    return null;
  }
}

/** API로 마켓 전체 상품 sno 수집 */
async function fetchMarketProductSnos(marketSno: string, token: string): Promise<{ marketName: string; snos: string[] }> {
  const headers = apiHeaders(token);

  // 마켓명
  let marketName = "";
  try {
    const mRes = await fetch(`https://api.a-bly.com/api/v2/markets/${marketSno}/`, { headers, signal: AbortSignal.timeout(10000) });
    if (mRes.ok) marketName = (await mRes.json())?.market?.name ?? "";
  } catch { /* ignore */ }

  // home_goods 페이지네이션
  const allSnos = new Set<string>();
  let nextToken: string | null = null;

  for (let p = 0; p < 30; p++) {
    let url = `https://api.a-bly.com/api/v2/markets/${marketSno}/home_goods/?order=RECOMMEND`;
    if (nextToken) url += `&next_token=${encodeURIComponent(nextToken)}`;

    const res = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
    if (!res.ok) break;
    const data = await res.json();

    for (const comp of data.components ?? []) {
      for (const item of comp.entity?.item_list ?? []) {
        const sno = item.logging?.display?.goods_sno;
        if (sno) allSnos.add(String(sno));
      }
    }
    nextToken = data.next_token;
    if (!nextToken) break;
  }

  console.log(`[crawl-ably] 마켓 ${marketName} (${marketSno}): ${allSnos.size}개 상품`);
  return { marketName, snos: [...allSnos] };
}

// ── POST 핸들러 ─────────────────────────────────────────────────────

export async function POST(request: Request) {
  let body: any;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 }); }

  try {
    // 1. token 획득 (Puppeteer 1회만 사용)
    const token = await getAblyToken();
    if (!token) return NextResponse.json({ error: "에이블리 토큰 획득 실패" }, { status: 500 });

    // 2-A. 마켓 URL → 상품 목록
    if (body.marketUrl) {
      const marketMatch = body.marketUrl.match(/markets\/(\d+)/);
      if (!marketMatch) return NextResponse.json({ error: "마켓 URL 형식 오류" }, { status: 400 });

      const market = await fetchMarketProductSnos(marketMatch[1], token);

      if (!body.crawlProducts) {
        return NextResponse.json({
          marketName: market.marketName,
          productUrls: market.snos.map((s) => `https://m.a-bly.com/goods/${s}`),
          productCount: market.snos.length,
        });
      }

      // 마켓 전체 크롤링
      const results: (AblyCrawledProduct | null)[] = [];
      for (const sno of market.snos) {
        results.push(await crawlProductByApi(sno, token));
      }
      return NextResponse.json({
        marketName: market.marketName,
        results: results.filter(Boolean),
        failCount: results.filter((r) => r === null).length,
      });
    }

    // 2-B. 개별 상품 URL 크롤링
    const urls: string[] = body?.urls ?? [];
    if (!urls.length) return NextResponse.json({ error: "URL이 없습니다." }, { status: 400 });

    const results: (AblyCrawledProduct | null)[] = [];
    for (const url of urls) {
      const snoMatch = url.match(/goods\/(\d+)/);
      if (snoMatch) results.push(await crawlProductByApi(snoMatch[1], token));
    }

    return NextResponse.json({
      results: results.filter(Boolean),
      failCount: results.filter((r) => r === null).length,
    });
  } finally {
    if (browserInstance) {
      await browserInstance.close().catch(() => {});
      browserInstance = null;
    }
  }
}
