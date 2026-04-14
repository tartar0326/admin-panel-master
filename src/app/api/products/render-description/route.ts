import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseClient";
import { ensureDetailImageUnderMaxBytes } from "@/lib/image-compress-sharp";
import sharp from "sharp";
import type { Browser } from "puppeteer";
import {
  DETAIL_IMAGE_CONTENT_WIDTH_PX,
  DETAIL_IMAGE_MAX_BYTES,
} from "@/constants/detail-image-width";
import { resizeDetailRasterToFixedWidth } from "@/lib/detail-image-raster";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function sanitizeDetailHtmlForScreenshot(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "")
    .replace(/\son\w+\s*=\s*["'][^"']*["']/gi, "");
}

export async function POST(request: Request) {
  let browser: Browser | null = null;
  try {
    const body = await request.json();
    const html = body?.html as string | undefined;
    const sellerId = body?.sellerId as string | undefined;

    if (!html?.trim() || html.trim() === "<p></p>") {
      return NextResponse.json({ error: "렌더할 HTML이 없습니다." }, { status: 400 });
    }
    if (!sellerId?.trim()) {
      return NextResponse.json({ error: "sellerId가 필요합니다." }, { status: 400 });
    }

    const sanitized = sanitizeDetailHtmlForScreenshot(html);
    const wrapped = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 16px; background: #fff; color: #111; font-family: system-ui, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif; font-size: 14px; line-height: 1.55; }
    img { max-width: 100%; height: auto; vertical-align: middle; }
    table { border-collapse: collapse; width: 100%; max-width: 100%; word-break: break-word; }
    td, th { border: 1px solid #ddd; padding: 8px; font-size: 13px; }
    p { margin: 0.5em 0; }
  </style></head><body>${sanitized}</body></html>`;

    const puppeteer = await import("puppeteer");
    browser = await puppeteer.default.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
      ],
    });

    const page = await browser.newPage();
    try {
      await page.setViewport({
        width: DETAIL_IMAGE_CONTENT_WIDTH_PX,
        height: 720,
        deviceScaleFactor: 2,
      });
      await page.setContent(wrapped, { waitUntil: "load", timeout: 60000 });
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            setTimeout(resolve, 500);
          })
      );
      // PNG 캡처 → 무손실 중간 버퍼 → WebP 1회 인코딩 (JPEG 이중 손실 방지)
      const screenshot = await page.screenshot({
        type: "png",
        fullPage: true,
        captureBeyondViewport: true,
      });
      const pngBuf = await resizeDetailRasterToFixedWidth(Buffer.from(screenshot));
      const ensured = await ensureDetailImageUnderMaxBytes(pngBuf, DETAIL_IMAGE_MAX_BYTES);
      const meta = await sharp(ensured.buffer).metadata();

      const fileName = `desc-render-${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ensured.extension}`;
      const path = `${sellerId.trim()}/${fileName}`;

      const { error } = await supabaseAdmin.storage.from("products-tmp").upload(path, ensured.buffer, {
        contentType: ensured.contentType,
        upsert: false,
      });

      if (error) {
        console.error("[render-description] 업로드 실패:", error.message);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      const {
        data: { publicUrl },
      } = supabaseAdmin.storage.from("products-tmp").getPublicUrl(path);

      const format: "webp" | "jpeg" = ensured.extension === "webp" ? "webp" : "jpeg";

      return NextResponse.json({
        url: publicUrl,
        width: meta.width ?? DETAIL_IMAGE_CONTENT_WIDTH_PX,
        height: meta.height ?? 0,
        format,
      });
    } finally {
      await page.close();
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[render-description]", msg);
    return NextResponse.json({ error: msg || "렌더링에 실패했습니다." }, { status: 500 });
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}
