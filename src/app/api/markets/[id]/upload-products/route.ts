import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { supabaseAdmin } from "@/lib/supabaseClient";
import { generateSnowflakeId } from "@/lib/snowflake";
import { classifyProductCategory, translateProductTitle } from "@/utils/translator";
import { cloneProductToVNWithTx } from "@/app/feature/products/actions/clone/vn.actions";
import { getKRWtoVND } from "@/app/feature/products/actions/exchange-rate.actions";
import sharp from "sharp";
import { ensureImageBufferUnderMaxBytes } from "@/lib/image-compress-sharp";
// MAX_WEBP_ENCODE_SIDE 제거: 썸네일이 JPEG로 전환되어 WebP 한도 불필요
import type { Browser } from "puppeteer";
import type { ImageDto } from "@drizzle/dto/image.dto";
import {
  DETAIL_IMAGE_CONTENT_WIDTH_PX,
  MAX_DETAIL_STITCH_CANVAS_HEIGHT,
} from "@/constants/detail-image-width";
import { resizeDetailRasterToFixedWidth } from "@/lib/detail-image-raster";
import {
  type DetailStitchTile,
  splitTileVerticalIfNeeded,
  groupTilesByMaxCanvasHeight,
  uploadDetailChunksFromResizedPng,
} from "@/lib/detail-image-chunk-upload";

export const dynamic = "force-dynamic";
/** Puppeteer(Chromium) 사용 — Edge 런타임 불가 */
export const runtime = "nodejs";
export const maxDuration = 300; // 이미지 다운로드+Puppeteer 렌더링 포함 — 기본 30초로는 부족

// ── 카테고리 tag → DB id 전체 맵 (categories 테이블 기준) ──────────────────
const CATEGORY_TAG_TO_ID: Record<string, string> = {
  // level 0
  women:  "781857145287427606",
  men:    "781857145285907363",
  beauty: "806862829347930112",
  // level 1 – women
  "women:tops":               "781857145285604416",
  "women:bottoms":            "781857145286673346",
  "women:outerwear":          "781857145286034367",
  "women:onepiece":           "781857145288061673",
  "women:set":                "781857145288099889",
  "women:shoes":              "781857145287169233",
  "women:bags":               "781857145284176790",
  "women:accessories":        "781857145287512833",
  "women:underwear;loungewear": "781857145286350165",
  "women:sports;leisure":     "781857145286449550",
  "women:kids":               "781857145284118196",
  // level 1 – men
  "men:tops":                 "781857145287584874",
  "men:bottoms":              "781857145285573721",
  "men:outerwear":            "781857145287160532",
  "men:set":                  "781857145284257437",
  "men:shoes":                "781857145287647429",
  "men:bags":                 "781857145287861131",
  "men:accessories":          "781857145285421985",
  "men:underwear;loungewear": "781857145287437308",
  "men:sports;leisure":       "781857145284970325",
  "men:kids":                 "781857145284221906",
  // level 1 – beauty
  "beauty:skin_care":  "806862829347930113",
  "beauty:makeup":     "806862829347930129",
  "beauty:nail":       "806862829347930147",
  "beauty:tool":       "806862829347930156",
  "beauty:fragrance":  "806862829347930166",
  "beauty:hair_care":  "806862829347930176",
  "beauty:body_care":  "806862829347930192",
  "beauty:set":        "806862829347930206",
  // level 2 – women:tops
  "women:tops:sweatshirt":         "781857145286694539",
  "women:tops:hoodie":             "781857145288129797",
  "women:tops:shirt;blouse":       "781857145285811754",
  "women:tops:tshirt;long_sleeve": "781857145284303887",
  "women:tops:tshirt;short_sleeve":"781857145285201854",
  "women:tops:tshirt;polo":        "781857145285312032",
  "women:tops:knit;sweater":       "781857145284475584",
  "women:tops:tshirt;sleeveless":  "781857145287410959",
  "women:tops:other":              "781857145287705976",
  // level 2 – women:bottoms
  "women:bottoms:denim":           "781857145284360205",
  "women:bottoms:training;jogger": "781857145287030071",
  "women:bottoms:cotton":          "781857145287818271",
  "women:bottoms:slacks":          "781857145285661448",
  "women:bottoms:shorts":          "781857145286274742",
  "women:bottoms:leggings":        "781857145287993027",
  "women:bottoms:other":           "781857145284195414",
  // level 2 – women:outerwear
  "women:outerwear:hoodie_zip_up": "781857145288045139",
  "women:outerwear:cardigan":      "781857145284894202",
  "women:outerwear:jacket":        "781857145287176331",
  "women:outerwear:coat":          "781857145286504516",
  "women:outerwear:mustang":       "781857145285836331",
  "women:outerwear:fleece":        "781857145285142371",
  "women:outerwear:long_padding":  "781857145285489390",
  "women:outerwear:short_padding": "781857145285947855",
  "women:outerwear:padding_vest":  "781857145285169557",
  "women:outerwear:other":         "781857145286232967",
  // level 2 – women:onepiece
  "women:onepiece:mini": "781857145283982897",
  "women:onepiece:long": "781857145286342441",
  // level 2 – women:shoes
  "women:shoes:sneakers":          "781857145284681044",
  "women:shoes:padding;fur":       "781857145285475202",
  "women:shoes:boots;walker":      "781857145287035229",
  "women:shoes:dress_shoes":       "781857145286915506",
  "women:shoes:sandals;slippers":  "781857145285120671",
  "women:shoes:athletic":          "781857145284293277",
  "women:shoes:accessories":       "781857145285151488",
  // level 2 – women:bags
  "women:bags:messenger;cross":    "781857145284827372",
  "women:bags:shoulder":           "781857145286837939",
  "women:bags:backpack":           "781857145286551989",
  "women:bags:tote":               "781857145284030715",
  "women:bags:eco":                "781857145287827127",
  "women:bags:boston;duffle":      "781857145287213374",
  "women:bags:waist":              "781857145284439752",
  "women:bags:pouch":              "781857145287465472",
  "women:bags:briefcase":          "781857145287125963",
  "women:bags:accessories":        "781857145286373983",
  "women:bags;wallet":             "781857145287555413",
  "women:bags:clutch":             "781857145287253839",
  // level 2 – women:accessories
  "women:accessories:hat":                "781857145287285580",
  "women:accessories:muffler":            "781857145286129677",
  "women:accessories:jewelry":            "781857145285654452",
  "women:accessories:socks;legwear":      "781857145288033608",
  "women:accessories:sunglasses;eyewear": "781857145285855149",
  "women:accessories:watch":              "781857145284772832",
  "women:accessories:belt":               "781857145287883115",
  "women:accessories:other":              "781857145287748005",
  // level 2 – women:underwear;loungewear
  "women:underwear;loungewear:home":   "781857145286316066",
  "women:underwear;loungewear:top":    "781857145285000301",
  "women:underwear;loungewear:bottom": "781857145285033768",
  "women:underwear;loungewear:set":    "781857145287401649",
  // level 2 – women:sports;leisure
  "women:sports;leisure:tops":               "781857145287075636",
  "women:sports;leisure:outerwear":          "781857145286956796",
  "women:sports;leisure:set":               "781857145285265352",
  "women:sports;leisure:bottoms":            "781857145284825978",
  "women:sports;leisure:skirt":             "781857145285898203",
  "women:sports;leisure:dress":             "781857145287294642",
  "women:sports;leisure:swimwear;beachwear": "781857145287285257",
  "women:sports;leisure:shoes":             "781857145287805067",
  "women:sports;leisure:equipment":         "781857145286105925",
  "women:sports;leisure:bags":              "781857145287191161",
  "women:sports;leisure:accessories":       "781857145285057113",
  "women:sports;leisure:hat":               "781857145287632535",
  // level 2 – women:kids
  "women:kids:tops":               "781857145284614364",
  "women:kids:outerwear":          "781857145285220338",
  "women:kids:shoes":              "781857145284320819",
  "women:kids:bottoms":            "781857145285942665",
  "women:kids:dress;skirt":        "781857145286300280",
  "women:kids:set":                "781857145285340632",
  "women:kids:under_12_months":    "781857145287284028",
  "women:kids:underwear;loungewear":"781857145287869183",
  "women:kids:bags;wallet":        "781857145284212614",
  "women:kids:hat":                "781857145287851334",
  "women:kids:accessories":        "781857145285512864",
  // level 2 – men:tops
  "men:tops:sweatshirt":          "781857145284646192",
  "men:tops:hoodie":              "781857145286667065",
  "men:tops:shirt;blouse":        "781857145287531005",
  "men:tops:tshirt;long_sleeve":  "781857145284088386",
  "men:tops:tshirt;short_sleeve": "781857145284456118",
  "men:tops:tshirt;polo":         "781857145284127233",
  "men:tops:knit;sweater":        "781857145286276182",
  "men:tops:tshirt;sleeveless":   "781857145285041598",
  "men:tops:other":               "781857145284591296",
  // level 2 – men:bottoms
  "men:bottoms:denim":            "781857145286985250",
  "men:bottoms:training;jogger":  "781857145284296878",
  "men:bottoms:cotton":           "781857145285789273",
  "men:bottoms:slacks":           "781857145284944517",
  "men:bottoms:shorts":           "781857145287325614",
  "men:bottoms:leggings":         "781857145285289624",
  "men:bottoms:other":            "781857145286911526",
  // level 2 – men:outerwear
  "men:outerwear:hoodie_zip_up":  "781857145286372333",
  "men:outerwear:cardigan":       "781857145285426485",
  "men:outerwear:jacket":         "781857145284445353",
  "men:outerwear:coat":           "781857145284240047",
  "men:outerwear:vest":           "781857145285411494",
  "men:outerwear:short_padding":  "781857145285932575",
  "men:outerwear:long_padding":   "781857145287178622",
  "men:outerwear:padding_vest":   "781857145284557747",
  "men:outerwear:fleece":         "781857145285227905",
  "men:outerwear:mustang":        "781857145287807278",
  "men:outerwear:other":          "781857145287394281",
  // level 2 – men:shoes
  "men:shoes:sneakers":           "781857145286656392",
  "men:shoes:padding;fur":        "781857145284380177",
  "men:shoes:boots;walker":       "781857145285392916",
  "men:shoes:dress_shoes":        "781857145286624935",
  "men:shoes:sandals;slippers":   "781857145286145588",
  "men:shoes:athletic":           "781857145284708407",
  "men:shoes:accessories":        "781857145287566768",
  "men:shoes:other":              "781857145284209687",
  // level 2 – men:bags
  "men:bags:messenger;cross":     "781857145283961163",
  "men:bags:shoulder":            "781857145286434328",
  "men:bags:backpack":            "781857145287827884",
  "men:bags:tote":                "781857145287759420",
  "men:bags:eco":                 "781857145284964007",
  "men:bags:boston;duffle":       "781857145284716776",
  "men:bags:waist":               "781857145287662482",
  "men:bags:pouch":               "781857145284823876",
  "men:bags:briefcase":           "781857145285438687",
  "men:bags:carrier":             "781857145285053940",
  "men:bags:accessories":         "781857145286440497",
  "men:bags;wallet":              "781857145286153676",
  "men:bags:clutch":              "781857145286439977",
  // level 2 – men:accessories
  "men:accessories:hat":                "781857145287712356",
  "men:accessories:muffler":            "781857145285474803",
  "men:accessories:jewelry":            "781857145285564053",
  "men:accessories:socks;legwear":      "781857145288096621",
  "men:accessories:sunglasses;eyewear": "781857145285483184",
  "men:accessories:watch":              "781857145284077767",
  "men:accessories:belt":               "781857145284277882",
  "men:accessories:other":              "781857145286911614",
  // level 2 – men:underwear;loungewear
  "men:underwear;loungewear:home":      "781857145284133431",
  "men:underwear;loungewear:underwear": "781857145287424970",
  // level 2 – men:sports;leisure
  "men:sports;leisure:tops":               "781857145285461464",
  "men:sports;leisure:outerwear":          "781857145287119708",
  "men:sports;leisure:set":               "781857145286446313",
  "men:sports;leisure:bottoms":            "781857145287788995",
  "men:sports;leisure:swimwear;beachwear": "781857145286937484",
  "men:sports;leisure:shoes":             "781857145286475786",
  "men:sports;leisure:equipment":         "781857145284466995",
  "men:sports;leisure:bags":              "781857145284122330",
  "men:sports;leisure:accessories":       "781857145286509242",
  "men:sports;leisure:hat":               "781857145284859314",
  // level 2 – men:kids
  "men:kids:tops":                "781857145287475578",
  "men:kids:outerwear":           "781857145284953833",
  "men:kids:shoes":               "781857145287240408",
  "men:kids:bottoms":             "781857145285946418",
  "men:kids:set":                 "781857145285640287",
  "men:kids:under_12_months":     "781857145284154225",
  "men:kids:underwear;loungewear":"781857145286415419",
  "men:kids:bags;wallet":         "781857145287620865",
  "men:kids:hat":                 "781857145287188692",
  "men:kids:accessories":         "781857145284995836",
  // level 2 – beauty:skin_care
  "beauty:skin_care:facial_care": "806862829347930114",
  "beauty:skin_care:cleansing":   "806862829347930123",
  // level 2 – beauty:makeup
  "beauty:makeup:base_makeup":   "806862829347930130",
  "beauty:makeup:eye_makeup":    "806862829347930135",
  "beauty:makeup:lip_makeup":    "806862829347930140",
  "beauty:makeup:cheek_contour": "806862829347930144",
  // level 2 – beauty:nail
  "beauty:nail:nail_art":  "806862829347930148",
  "beauty:nail:nail_care": "806862829347930152",
  "beauty:nail:nail_tool": "806862829347930154",
  // level 2 – beauty:tool
  "beauty:tool:makeup_tool": "806862829347930157",
  "beauty:tool:care_tool":   "806862829347930161",
  "beauty:tool:nail_tool":   "806862829347930164",
  // level 2 – beauty:fragrance
  "beauty:fragrance:body_fragrance": "806862829347930167",
  "beauty:fragrance:home_fragrance": "806862829347930172",
  // level 2 – beauty:hair_care
  "beauty:hair_care:basic_care":  "806862829347930177",
  "beauty:hair_care:styling":     "806862829347930183",
  "beauty:hair_care:scalp_care":  "806862829347930188",
  // level 2 – beauty:body_care
  "beauty:body_care:body_moisture": "806862829347930193",
  "beauty:body_care:hand_foot":     "806862829347930198",
  "beauty:body_care:special_care":  "806862829347930203",
  // level 2 – beauty:set
  "beauty:set:collection": "806862829347930207",
};

// 남녀구분 텍스트 → gender prefix
const GENDER_PREFIX_MAP: Record<string, "women" | "men" | "beauty"> = {
  여성의류: "women", 여성: "women", women: "women",
  남성의류: "men",   남성: "men",   men: "men",
  공용: "women", 유니섹스: "women",
  뷰티: "beauty", 화장품: "beauty", beauty: "beauty",
};

function resolveGenderPrefix(genderCategory?: string): "women" | "men" | "beauty" | null {
  if (!genderCategory) return null;
  return GENDER_PREFIX_MAP[genderCategory.trim().replace(/\s+/g, "")] ?? null;
}

export interface SabangnetRow {
  productCode: string;
  sku: string;           // 자체상품코드 (판매자 자사 SKU)
  brand?: string;        // 브랜드명
  displayName: string;
  displayPrice: number;
  consumerPrice?: number; // TAG가 / 정가
  discount: number;
  isActive: boolean;
  isPublished: boolean;
  thumbnailUrl?: string;
  imageUrls?: string[];
  option1Name?: string;
  option1Values?: string; // 쉼표 구분
  option2Name?: string;
  option2Values?: string; // 쉼표 구분
  stock: number;
  descriptionHtml?: string; // 상품상세 HTML — URL 합성·렌더 이미지화 후 images·description 반영
  material?: string;         // 혼용율/소재
  manufacturingCompany?: string;
  manufacturingCountry?: string;
  warrantyOptions?: string;
  genderCategory?: string;   // 남녀구분 → 카테고리 자동 매핑용
  crawlUrl?: string;          // 무센트 등 공식 홈페이지 URL — 크롤링으로 이미지 추출
}

/** 썸네일·서브 이미지 가로:세로 = 4:5 (중앙 크롭) */
const PRODUCT_IMAGE_ASPECT_W = 4;
const PRODUCT_IMAGE_ASPECT_H = 5;
/** 크롭 후 긴 변 상한(px), 초과 시 축소만 (확대 없음) */
const PRODUCT_IMAGE_MAX_LONG_EDGE = 2400;

function cropRect4x5Center(
  w: number,
  h: number
): { left: number; top: number; width: number; height: number } {
  const targetRatio = PRODUCT_IMAGE_ASPECT_W / PRODUCT_IMAGE_ASPECT_H;
  const cur = w / h;
  if (cur > targetRatio) {
    const cw = Math.round(h * targetRatio);
    return { left: Math.round((w - cw) / 2), top: 0, width: cw, height: h };
  }
  if (cur < targetRatio) {
    const ch = Math.round(w / targetRatio);
    return { left: 0, top: Math.round((h - ch) / 2), width: w, height: ch };
  }
  return { left: 0, top: 0, width: w, height: h };
}

/**
 * 썸네일/서브용: 회전 → 4:5 중앙 크롭 → 긴 변 2400 초과 시 비율 유지 축소 → JPEG q98
 * JPEG mozjpeg + 4:4:4 크로마는 고주파 사진 텍스처에서 WebP q94보다 시각 품질이 높습니다.
 */
async function rasterToProductJpeg(buffer: Buffer): Promise<{
  buffer: Buffer;
  contentType: string;
}> {
  const { data: rotated, info } = await sharp(buffer, { animated: false })
    .rotate()
    .toBuffer({ resolveWithObject: true });
  const w = info.width ?? 0;
  const h = info.height ?? 0;
  if (!w || !h) {
    throw new Error("이미지 크기를 읽을 수 없습니다.");
  }
  const crop = cropRect4x5Center(w, h);
  let pipeline = sharp(rotated).extract(crop);
  const longEdge = Math.max(crop.width, crop.height);
  if (longEdge > PRODUCT_IMAGE_MAX_LONG_EDGE) {
    pipeline = pipeline.resize(
      crop.height >= crop.width
        ? { height: PRODUCT_IMAGE_MAX_LONG_EDGE }
        : { width: PRODUCT_IMAGE_MAX_LONG_EDGE }
    );
  }
  const buf = await pipeline
    .jpeg({ quality: 98, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toBuffer();
  return { buffer: buf, contentType: "image/jpeg" };
}

async function imageDimensionsFromBuffer(buf: Buffer): Promise<{ width: number; height: number }> {
  const meta = await sharp(buf).metadata();
  return { width: meta.width ?? 0, height: meta.height ?? 0 };
}

/** rendered_content.format — 에디터/스토어와 동일한 문자열 */
function formatFromFileName(fileName: string): "jpeg" | "webp" | "png" {
  const l = fileName.toLowerCase();
  if (l.endsWith(".webp")) return "webp";
  if (l.endsWith(".png")) return "png";
  return "jpeg";
}

function escapeHtmlAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

/** 상세 본문 HTML — 에디터 양식과 맞춤 (청크별 img 태그 생성) */
function detailContentImgTags(imageUrls: string[]): string {
  return imageUrls
    .map((url, i) => {
      const src = escapeHtmlAttr(url);
      const idx = String(i + 1).padStart(3, "0");
      return `<img src="${src}" alt="detail_${idx}" title="상세_${idx}" />`;
    })
    .join("\n");
}

type RenderedImageMeta = { url: string; width: number; height: number; format: "jpeg" | "webp" | "png" };

/**
 * product_descriptions.description_data — 앱 스펙: language + content + rendered_content(배열)
 * rendered_content: { url, width, height, alt }[] (4000px 청크 각각)
 */
function buildDescriptionDataPayload(
  contentHtml: string,
  renderedChunks: RenderedImageMeta[] | null,
  languageCode: string
): Record<string, unknown> {
  let content = (contentHtml ?? "").trim();
  if (content && !content.endsWith("<p></p>")) {
    content += "<p></p>";
  }
  const langUpper = (languageCode ?? "ko").trim().slice(0, 2).toUpperCase();
  const out: Record<string, unknown> = {
    language: langUpper,
    content,
  };
  if (renderedChunks && renderedChunks.length > 0) {
    out.rendered_content = renderedChunks.map((c, i) => {
      const idx = String(i + 1).padStart(3, "0");
      return {
        url: c.url,
        width: c.width ?? 0,
        height: c.height ?? 0,
        alt: `detail_${idx}`,
      };
    });
  }
  return out;
}

// 외부 이미지 URL → WebP 변환 후 Supabase 업로드 (최종 WebP 기준 width/height)
async function downloadAndUploadImage(
  url: string,
  bucket: string,
  filePath: string,
  alt: string
): Promise<ImageDto | null> {
  try {
    if (!url || !url.startsWith("http")) return null;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    clearTimeout(timeoutId);

    if (!res.ok) return null;

    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let converted: Buffer;
    let convertedMime: string;
    try {
      const out = await rasterToProductJpeg(buffer);
      converted = out.buffer;
      convertedMime = out.contentType;
    } catch (convErr: unknown) {
      console.error("Image → 4:5 JPEG 변환 실패:", convErr instanceof Error ? convErr.message : convErr);
      return null;
    }

    // rasterToProductJpeg가 JPEG q98로 인코딩 → 2400px 기준 대부분 5MB 이하.
    // 극히 드문 초과 케이스를 위한 안전망으로만 호출.
    const ensured = await ensureImageBufferUnderMaxBytes(converted, convertedMime);
    const uploadPath = filePath.includes(".")
      ? filePath.replace(/\.[^/.]+$/, `.${ensured.extension}`)
      : `${filePath}.${ensured.extension}`;

    const { error } = await supabaseAdmin.storage
      .from(bucket)
      .upload(uploadPath, ensured.buffer, {
        contentType: ensured.contentType,
        upsert: true,
      });

    if (error) {
      console.error("Image upload error:", error.message);
      return null;
    }

    const { data } = supabaseAdmin.storage.from(bucket).getPublicUrl(uploadPath);
    const { width, height } = await imageDimensionsFromBuffer(ensured.buffer);
    return { url: data.publicUrl, alt, width, height };
  } catch (err: unknown) {
    console.error("Image download/upload failed:", err instanceof Error ? err.message : err);
    return null;
  }
}

// ── 공식 홈페이지 크롤링 (Cafe24 기반 — mucent.kr 등) ────────────────────────
interface CrawledProductImages {
  thumbnailUrl: string;         // 대표 이미지 (big)
  subImageUrls: string[];       // 서브/커버 이미지 (big, 최대 4개)
  detailImageUrls: string[];    // 상세 이미지
}

async function crawlProductPage(pageUrl: string, browserHolder?: DetailBrowserHolder): Promise<CrawledProductImages | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(pageUrl, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
    });
    clearTimeout(timeoutId);
    if (!res.ok) return null;

    const html = await res.text();
    const baseUrl = new URL(pageUrl).origin;

    // 1. 상품 이미지: JSON-LD 의 image 배열에서 추출 (가장 신뢰도 높음)
    let productBigUrls: string[] = [];
    const jsonLdMatch = html.match(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
    if (jsonLdMatch) {
      try {
        const ld = JSON.parse(jsonLdMatch[1]);
        const images: string[] = Array.isArray(ld.image) ? ld.image : ld.image ? [ld.image] : [];
        productBigUrls = images.map((u: string) => {
          if (u.startsWith("//")) return `https:${u}`;
          if (u.startsWith("/")) return `${baseUrl}${u}`;
          return u;
        }).filter((u: string) => /^https?:\/\//.test(u));
      } catch { /* JSON 파싱 실패 무시 */ }
    }

    // JSON-LD 없으면 ThumbImage 에서 big 경로로 변환
    // 두 단계: img 태그 전체 매칭 후 src 별도 추출 (속성 순서 무관)
    if (productBigUrls.length === 0) {
      const thumbTagRegex = /<img\b[^>]*ThumbImage[^>]*>/gi;
      let m: RegExpExecArray | null;
      while ((m = thumbTagRegex.exec(html)) !== null) {
        const srcMatch = m[0].match(/\bsrc=["']([^"']+)["']/i);
        if (!srcMatch) continue;
        let src = srcMatch[1];
        if (src.startsWith("//")) src = `https:${src}`;
        else if (src.startsWith("/")) src = `${baseUrl}${src}`;
        // small → big 변환
        const big = src
          .replace(/\/product\/small\//, "/product/big/")
          .replace(/\/product\/extra\/small\//, "/product/extra/big/");
        productBigUrls.push(big);
      }
    }

    // 2. 상세 이미지: edibot-product-detail 내 img 또는 NNEditor 경로
    const detailImageUrls: string[] = [];
    const seen = new Set<string>();

    // edibot 블록 추출
    const edibotMatch = html.match(/class=["'][^"']*edibot-product-detail[^"']*["'][^>]*>([\s\S]*?)(?=<\/div>\s*<\/div>\s*<div[^>]+class=["'][^"']*xans-product|$)/i);
    const detailHtml = edibotMatch ? edibotMatch[0] : html;

    // NNEditor 이미지 URL 패턴
    const detailImgRegex = /<img[^>]+src=["']([^"']*\/web\/upload\/NNEditor\/[^"']+)["']/gi;
    let dm: RegExpExecArray | null;
    while ((dm = detailImgRegex.exec(detailHtml)) !== null) {
      let src = dm[1];
      if (src.startsWith("//")) src = `https:${src}`;
      else if (src.startsWith("/")) src = `${baseUrl}${src}`;
      if (!seen.has(src)) {
        seen.add(src);
        detailImageUrls.push(src);
      }
    }

    // NNEditor 패턴 없으면 detail 영역의 모든 img
    if (detailImageUrls.length === 0 && edibotMatch) {
      const allImgRegex = /<img[^>]+src=["']([^"']+)["']/gi;
      let aim: RegExpExecArray | null;
      while ((aim = allImgRegex.exec(edibotMatch[0])) !== null) {
        let src = aim[1];
        if (src.startsWith("data:") || src.startsWith("javascript:")) continue;
        if (src.startsWith("//")) src = `https:${src}`;
        else if (src.startsWith("/")) src = `${baseUrl}${src}`;
        if (!seen.has(src)) {
          seen.add(src);
          detailImageUrls.push(src);
        }
      }
    }

    if (productBigUrls.length === 0 && detailImageUrls.length === 0) {
      if (browserHolder) return crawlWithPuppeteer(pageUrl, browserHolder);
      return null;
    }

    const thumbnailUrl = productBigUrls[0] ?? "";
    const subImageUrls = productBigUrls.slice(1, 5); // 서브이미지 최대 4개

    console.log(
      `[crawlProductPage] ${pageUrl} → thumb:${thumbnailUrl ? "O" : "X"}, sub:${subImageUrls.length}, detail:${detailImageUrls.length}`
    );

    return { thumbnailUrl, subImageUrls, detailImageUrls };
  } catch (err: unknown) {
    console.error("[crawlProductPage] 크롤링 실패:", err instanceof Error ? err.message : err);
    return null;
  }
}

async function crawlWithPuppeteer(
  pageUrl: string,
  browserHolder: DetailBrowserHolder,
): Promise<CrawledProductImages | null> {
  const browser = await ensureDetailBrowser(browserHolder);
  if (!browser) return null;
  const page = await browser.newPage();
  try {
    await page.goto(pageUrl, { waitUntil: "networkidle2", timeout: 25000 });
    const result = await page.evaluate(() => {
      const bigImgs = Array.from(
        document.querySelectorAll(".BigImage, .keyImg img, .xans-product-image img, #representImage")
      )
        .map((img) => (img as HTMLImageElement).src)
        .filter((src) => src && !src.startsWith("data:") && src.startsWith("http"));

      const detail =
        document.querySelector(".edibot-product-detail") ||
        document.querySelector("#prdDetail") ||
        document.querySelector(".xans-product-detail");
      const detailImgs = detail
        ? Array.from(detail.querySelectorAll("img"))
            .map((img) => (img as HTMLImageElement).src || img.getAttribute("data-src") || "")
            .filter((src) => src && !src.startsWith("data:") && src.startsWith("http"))
        : [];
      return { bigImgs, detailImgs };
    });

    if (result.bigImgs.length === 0 && result.detailImgs.length === 0) return null;
    console.log(
      `[crawlWithPuppeteer] ${pageUrl} → thumb:${result.bigImgs[0] ? "O" : "X"}, sub:${result.bigImgs.length - 1}, detail:${result.detailImgs.length}`
    );
    return {
      thumbnailUrl: result.bigImgs[0] ?? "",
      subImageUrls: result.bigImgs.slice(1, 5),
      detailImageUrls: result.detailImgs,
    };
  } catch (err) {
    console.error("[crawlWithPuppeteer] 실패:", err instanceof Error ? err.message : err);
    return null;
  } finally {
    await page.close();
  }
}

/** HTML 스크린샷 시 뷰포트 폭 — 상세 이미지 가로와 동일 */
const DETAIL_SCREENSHOT_WIDTH = DETAIL_IMAGE_CONTENT_WIDTH_PX;

type DetailBrowserHolder = { current: Browser | null };

/**
 * 원본 해상도 그대로 PNG 타일 변환.
 * 리사이즈는 하지 않고 포맷 변환만 수행해 화질 손실을 최소화합니다.
 * scaleFactor < 1 인 경우에만 비율 축소(세로 총합 상한 초과 시).
 */
async function buildStitchTiles(buffers: Buffer[], scaleFactor = 1.0): Promise<DetailStitchTile[]> {
  const out: DetailStitchTile[] = [];
  for (const buf of buffers) {
    try {
      let pipeline: ReturnType<typeof sharp>;
      if (scaleFactor < 1) {
        const srcMeta = await sharp(buf).metadata();
        const w = Math.round((srcMeta.width ?? 1000) * scaleFactor);
        pipeline = sharp(buf).resize({ width: w, kernel: "lanczos3" });
      } else {
        pipeline = sharp(buf);
      }
      const { data, info } = await pipeline
        .png({ compressionLevel: 1 })
        .toBuffer({ resolveWithObject: true });
      out.push({ data, width: info.width, height: info.height });
    } catch {
      // 변환 실패 이미지 건너뜀
    }
  }
  return out;
}

function sanitizeDetailHtmlForScreenshot(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "")
    .replace(/\son\w+\s*=\s*["'][^"']*["']/gi, "");
}

function normalizeImageUrlFromHtml(raw: string): string | null {
  let u = raw.trim().replace(/^["']|["']$/g, "");
  const firstToken = u.split(/[,\s]/)[0];
  u = firstToken.trim();
  if (!u || u.startsWith("data:") || u.startsWith("javascript:") || u.startsWith("blob:")) {
    return null;
  }
  if (u.startsWith("//")) u = `https:${u}`;
  if (!/^https?:\/\//i.test(u)) return null;
  return u;
}

/** img src / lazy 속성 / srcset / inline url() 에서 이미지 URL 수집 (순서 유지·중복 제거) */
function extractImageUrlsFromDetailHtml(html: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const push = (raw: string) => {
    const u = normalizeImageUrlFromHtml(raw);
    if (u && !seen.has(u)) {
      seen.add(u);
      found.push(u);
    }
  };

  const attrNames = [
    "src",
    "data-src",
    "data-original",
    "data-lazy-src",
    "data-lazy",
    "data-ezsrc",
    "data-img",
    "data-skip-lazy",
    "data-lowsrc",
  ];
  for (const name of attrNames) {
    const re = new RegExp(
      `\\b${name.replace(/-/g, "\\-")}\\s*=\\s*["']?([^\\s"'=<>\`]+)`,
      "gi"
    );
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) !== null) {
      push(m[1]);
    }
  }

  const reSrcset = /(?:srcset|data-srcset)\s*=\s*["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = reSrcset.exec(html)) !== null) {
    for (const part of m[1].split(",")) {
      const url = part.trim().split(/\s+/)[0];
      if (url) push(url);
    }
  }

  const reUrl = /url\s*\(\s*["']?([^"')]+)["']?\s*\)/gi;
  while ((m = reUrl.exec(html)) !== null) {
    push(m[1]);
  }

  return found;
}

type DetailImageResult = {
  images: ImageDto[];
  chunkFormats: ("webp" | "jpeg")[];
  descriptionHtml: string;
  renderedFormat: "jpeg" | "webp" | "png";
};

async function renderDetailHtmlToScreenshotBuffer(
  html: string,
  browser: Browser
): Promise<Buffer | null> {
  const sanitized = sanitizeDetailHtmlForScreenshot(html);
  const wrapped = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 16px; background: #fff; color: #111; font-family: system-ui, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif; font-size: 14px; line-height: 1.55; }
    img { max-width: 100%; height: auto; vertical-align: middle; }
    table { border-collapse: collapse; width: 100%; max-width: 100%; word-break: break-word; }
    td, th { border: 1px solid #ddd; padding: 8px; font-size: 13px; }
    p { margin: 0.5em 0; }
  </style></head><body>${sanitized}</body></html>`;

  const page = await browser.newPage();
  try {
    await page.setViewport({
      width: DETAIL_SCREENSHOT_WIDTH,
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
    const screenshot = await page.screenshot({
      type: "png",
      fullPage: true,
      captureBeyondViewport: true,
    });
    return Buffer.from(screenshot);
  } catch (e: unknown) {
    console.warn(
      "[buildProductDetailImage] HTML 렌더 스크린샷 실패:",
      e instanceof Error ? e.message : e
    );
    return null;
  } finally {
    await page.close();
  }
}

async function ensureDetailBrowser(holder: DetailBrowserHolder): Promise<Browser | null> {
  if (holder.current) return holder.current;
  try {
    const puppeteer = await import("puppeteer");
    holder.current = await puppeteer.default.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
      ],
    });
    return holder.current;
  } catch (e: unknown) {
    console.warn(
      "[upload-products] Puppeteer 시작 실패:",
      e instanceof Error ? e.message : e
    );
    return null;
  }
}

/**
 * 상품 상세 HTML → (1) 이미지 URL 다운로드 후 세로 합성, 실패 시 (2) Puppeteer로 HTML 렌더 → 이미지.
 * 표·텍스트만 있는 경우에도 (2)로 처리합니다.
 */
async function buildProductDetailImage(
  html: string,
  productId: string,
  browserHolder: DetailBrowserHolder,
  detailImageAlt: string
): Promise<DetailImageResult | null> {
  if (!html?.trim()) return null;

  const urls = extractImageUrlsFromDetailHtml(html);
  // 상세 이미지 URL을 병렬 다운로드 (순서 유지)
  const buffers: Buffer[] = [];

  if (urls.length > 0) {
    const settled = await Promise.allSettled(
      urls.map(async (url) => {
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 20000);
        try {
          const res = await fetch(url, {
            signal: controller.signal,
            headers: { "User-Agent": "Mozilla/5.0" },
          });
          clearTimeout(tid);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return Buffer.from(await res.arrayBuffer());
        } catch {
          clearTimeout(tid);
          throw new Error("download failed");
        }
      })
    );
    for (const r of settled) {
      if (r.status === "fulfilled") buffers.push(r.value);
    }
  }

  const tryScreenshot = async (): Promise<DetailImageResult | null> => {
    if (html.trim().length < 15) return null;
    const browser = await ensureDetailBrowser(browserHolder);
    if (!browser) return null;
    const shot = await renderDetailHtmlToScreenshotBuffer(html, browser);
    if (!shot) return null;
    const resized = await resizeDetailRasterToFixedWidth(shot);
    const { images, chunkFormats, primaryFormat } = await uploadDetailChunksFromResizedPng(
      resized,
      productId,
      "detail-rendered",
      detailImageAlt,
      0
    );
    if (images.length === 0) return null;
    return {
      images,
      chunkFormats,
      descriptionHtml: detailContentImgTags(images.map((img) => img.url)),
      renderedFormat: primaryFormat === "jpeg" ? "jpeg" : "webp",
    };
  };

  if (buffers.length === 0) {
    return tryScreenshot();
  }

  const tiles = await buildStitchTiles(buffers);
  if (tiles.length === 0) {
    return tryScreenshot();
  }

  const expandedTiles = (
    await Promise.all(tiles.map((t) => splitTileVerticalIfNeeded(t, MAX_DETAIL_STITCH_CANVAS_HEIGHT)))
  ).flat();
  const groups = groupTilesByMaxCanvasHeight(expandedTiles, MAX_DETAIL_STITCH_CANVAS_HEIGHT);

  let globalChunkIndex = 0;
  const allImages: ImageDto[] = [];
  const allChunkFormats: ("webp" | "jpeg")[] = [];

  for (const group of groups) {
    const segmentHeight = group.reduce((s, t) => s + t.height, 0);
    const segmentW = Math.max(...group.map((t) => t.width), 1);
    let y = 0;
    const composites = group.map((r) => {
      const item = { input: r.data, top: y, left: 0 };
      y += r.height;
      return item;
    });

    let rawPng: Buffer;
    try {
      rawPng = await sharp({
        create: {
          width: segmentW,
          height: segmentHeight,
          channels: 3,
          background: { r: 255, g: 255, b: 255 },
        },
      })
        .composite(composites)
        .png({ compressionLevel: 1 })
        .toBuffer();
    } catch (e: unknown) {
      console.error("[buildProductDetailImage] 합성 PNG 실패:", e);
      return tryScreenshot();
    }

    const resizedPng = await resizeDetailRasterToFixedWidth(rawPng);
    const { images, chunkFormats } = await uploadDetailChunksFromResizedPng(
      resizedPng,
      productId,
      "detail-stitched",
      detailImageAlt,
      globalChunkIndex
    );
    globalChunkIndex += images.length;
    allImages.push(...images);
    allChunkFormats.push(...chunkFormats);
  }

  if (allImages.length === 0) {
    return tryScreenshot();
  }

  return {
    images: allImages,
    chunkFormats: allChunkFormats,
    descriptionHtml: detailContentImgTags(allImages.map((img) => img.url)),
    renderedFormat: allChunkFormats[0] === "jpeg" ? "jpeg" : "webp",
  };
}

function fallbackDescriptionHtmlFromRaw(html: string): string {
  const inner = sanitizeDetailHtmlForScreenshot(html);
  return `<div class="product-detail-html" style="max-width:100%;overflow:auto;">${inner}</div>`;
}


export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const params = await context.params;
  const marketId = params.id;

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const {
    rows,
    country,
    currency,
    language,
  }: {
    rows: SabangnetRow[];
    country: string;
    currency: string;
    language: string;
  } = body;

  if (!rows?.length) {
    return NextResponse.json({ error: "업로드할 데이터가 없습니다." }, { status: 400 });
  }

  // KR 업로드일 때만 사용할 환율 사전 조회 (루프 안에서 반복 조회 방지)
  let exchangeRate: Awaited<ReturnType<typeof getKRWtoVND>> | null = null;
  if (country === "KR") {
    try {
      exchangeRate = await getKRWtoVND();
    } catch (e) {
      console.warn("[upload-products] 환율 조회 실패, VN 클론 건너뜀:", e);
    }
  }

  // 상품코드 기준 그룹화 (한 상품이 여러 옵션 행으로 나뉘어 있는 경우 대응)
  // sku(자체상품코드) > productCode > AUTO 순으로 그룹 키 결정
  const grouped = new Map<string, SabangnetRow[]>();
  for (const row of rows) {
    const key = row.sku || row.productCode || `AUTO-${Date.now()}-${Math.random()}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(row);
  }

  // SKU 기준 DB 중복 체크 — meta->>'sku' 로 이미 등록된 상품 확인
  // KR 있고 VN 없는 케이스도 함께 조회하여 재등록 여부 결정
  const skuKeys = [...grouped.keys()].filter((k) => !k.startsWith("AUTO-"));

  // sku → { krProductId, hasVN } 매핑
  const existingKrMap = new Map<string, { krProductId: string; hasVN: boolean }>();

  if (skuKeys.length > 0) {
    try {
      const skuList = sql.join(skuKeys.map((k) => sql`${k}`), sql.raw(", "));
      // KR 상품 조회 (country = KR 또는 market 기준 — 이 API는 항상 KR 마켓이므로 country 무관)
      const krRows = await db.execute<{ sku: string; id: string }>(sql`
        SELECT meta->>'sku' AS sku, id::text AS id FROM products
        WHERE market_id = ${marketId}::bigint
          AND is_deleted = false
          AND country = 'KR'
          AND meta->>'sku' IN (${skuList})
      `);
      for (const r of krRows) {
        if (r.sku) existingKrMap.set(r.sku, { krProductId: r.id, hasVN: false });
      }

      // VN 클론 존재 여부 확인 (originProductId 기준)
      if (existingKrMap.size > 0) {
        const krIds = [...existingKrMap.values()].map((v) => sql`${v.krProductId}::bigint`);
        const krIdList = sql.join(krIds, sql.raw(", "));
        const vnRows = await db.execute<{ origin_id: string }>(sql`
          SELECT meta->>'originProductId' AS origin_id FROM products
          WHERE market_id = ${marketId}::bigint
            AND is_deleted = false
            AND country = 'VN'
            AND meta->>'originProductId' IN (${krIdList})
        `);
        for (const v of vnRows) {
          for (const [sku, info] of existingKrMap) {
            if (info.krProductId === v.origin_id) {
              existingKrMap.set(sku, { ...info, hasVN: true });
            }
          }
        }
      }
    } catch (e) {
      console.warn("[upload-products] SKU 중복 체크 실패 (계속 진행):", e);
    }
  }

  const results: Array<{
    productCode: string;
    success: boolean;
    error?: string;
    productId?: string;
  }> = [];

  const browserHolder: DetailBrowserHolder = { current: null };
  try {
  for (const [productCode, productRows] of grouped) {
    const first = productRows[0];

    const existingKr = existingKrMap.get(productCode);

    // KR + VN 모두 정상 등록된 경우 → 진짜 중복, 건너뛰기
    if (existingKr?.hasVN) {
      results.push({ productCode, success: false, error: "이미 등록된 상품 (SKU 중복)" });
      continue;
    }

    // KR은 있는데 VN이 없는 경우 → 기존 KR 소프트 삭제 후 재등록
    if (existingKr && !existingKr.hasVN) {
      try {
        console.log(`[upload-products] KR 있고 VN 없음 — 기존 KR 소프트 삭제 후 재등록: SKU=${productCode}, krId=${existingKr.krProductId}`);
        await db.execute(sql`
          UPDATE products
          SET is_deleted = true, is_active = false, is_published = false
          WHERE id = ${existingKr.krProductId}::bigint
        `);
      } catch (delErr: any) {
        console.warn(`[upload-products] 기존 KR 소프트 삭제 실패 (계속 진행): ${delErr.message}`);
      }
    }

    // ── 재시도 루프 (최대 3회) ──
    const MAX_RETRIES = 3;
    let lastError: any = null;
    let succeeded = false;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const productId = generateSnowflakeId();

      // ── 0. crawlUrl 이 있으면 공식 홈페이지 크롤링으로 이미지 추출 ──
      if (first.crawlUrl && !first.thumbnailUrl) {
        const crawled = await crawlProductPage(first.crawlUrl, browserHolder);
        if (crawled) {
          first.thumbnailUrl = crawled.thumbnailUrl;
          // 썸네일과 동일한 이미지 1개만 서브이미지로 사용
          first.imageUrls = crawled.thumbnailUrl ? [crawled.thumbnailUrl] : [];
          // 상세 이미지 URL → descriptionHtml 로 변환 (buildProductDetailImage가 파싱)
          if (crawled.detailImageUrls.length > 0) {
            first.descriptionHtml = crawled.detailImageUrls
              .map((u) => `<img src="${u}" />`)
              .join("\n");
          }
        }
      }

      // ── 1+2. 대표 이미지 + 서브 이미지 병렬 업로드 (Storage는 트랜잭션 밖) ──
      // downloadAndUploadImage 내부에서 실제 인코딩 포맷에 맞게 확장자를 교정하므로
      // 파일 경로에 확장자를 미리 포함하지 않아도 됩니다.
      const imageUrlsForUpload = first.imageUrls ?? [];
      const [thumbnailUploaded, ...subUploaded] = await Promise.all([
        first.thumbnailUrl
          ? downloadAndUploadImage(first.thumbnailUrl, "products", `${productId}/thumbnail`, "Product thumbnail")
          : Promise.resolve(null),
        ...imageUrlsForUpload.map((imgUrl, i) =>
          imgUrl
            ? downloadAndUploadImage(imgUrl, "products", `${productId}/image-${i}`, `Product detail ${i + 1}`)
            : Promise.resolve(null)
        ),
      ]);

      const thumbnailImage: ImageDto = thumbnailUploaded ?? {
        url: "",
        alt: "Product thumbnail",
        width: 0,
        height: 0,
      };
      const additionalImages: ImageDto[] = subUploaded.filter((img): img is ImageDto => img !== null);

      // ── 3. 상품상세 HTML → 합성/렌더 이미지는 product_descriptions.description_data에만 (images 배열에는 넣지 않음) ──
      const rawHtml = first.descriptionHtml ?? "";
      let stitchedDescriptionHtml = "";
      let descriptionRenderedChunks: RenderedImageMeta[] | null = null;
      if (rawHtml) {
        const subCount = (first.imageUrls ?? []).filter(Boolean).length;
        const stitched = await buildProductDetailImage(
          rawHtml,
          productId,
          browserHolder,
          `Product detail ${subCount + 1}`
        );
        if (stitched) {
          stitchedDescriptionHtml = stitched.descriptionHtml;
          descriptionRenderedChunks = stitched.images.map((img, i) => ({
            url: img.url,
            width: img.width ?? 0,
            height: img.height ?? 0,
            format: stitched.chunkFormats[i] === "jpeg" ? "jpeg" : "webp",
          }));
        } else {
          stitchedDescriptionHtml = fallbackDescriptionHtmlFromRaw(rawHtml);
        }
      }

      // ── 4. product_code — 시스템 부여 (스노우플레이크-국가코드). 사방넷 자체코드는 SKU·meta에만 유지
      const countrySuffix = country === "KR" ? "KR" : country === "VN" ? "VN" : country;
      const finalProductCode = `${productId}-${countrySuffix}`;

      // ── 5. 가격·할인 계산 ──
      // 엑셀 J=최종판매가(displayPrice), K=정가(consumerPrice) 일 때 할인 = 정가−최종판매가(원), 금액 할인
      const salePrice = first.displayPrice || 0;
      const consumerPrice = first.consumerPrice || 0;
      const displayPrice = consumerPrice > 0 ? consumerPrice : salePrice;
      const useSpreadDiscount =
        consumerPrice > 0 && salePrice > 0 && consumerPrice >= salePrice;
      let discountInsert: number;
      let discountIsPercentage: boolean;
      if (useSpreadDiscount) {
        discountInsert = Math.round(consumerPrice - salePrice);
        discountIsPercentage = false;
      } else {
        discountInsert = Math.round(first.discount ?? 0);
        discountIsPercentage = true;
      }

      // ── 6. 트랜잭션 전 외부 API 호출 (번역·카테고리 분류) ──
      // 트랜잭션 안에서 외부 API를 호출하면 DB 커넥션을 오래 점유하므로 밖에서 처리

      // 6-1. Gemini 카테고리 분류 (level0 + level1 + level2)
      const genderPrefix = resolveGenderPrefix(first.genderCategory);
      const categoryIdsToInsert: string[] = [];
      if (genderPrefix) {
        const level0Id = CATEGORY_TAG_TO_ID[genderPrefix];
        if (level0Id) categoryIdsToInsert.push(level0Id);
        try {
          const { level1, level2 } = await classifyProductCategory(first.displayName, genderPrefix);
          if (level1) {
            const level1Id = CATEGORY_TAG_TO_ID[level1];
            if (level1Id) categoryIdsToInsert.push(level1Id);
          }
          if (level2) {
            const level2Id = CATEGORY_TAG_TO_ID[level2];
            if (level2Id) categoryIdsToInsert.push(level2Id);
          }
        } catch (catErr: any) {
          console.warn(`[카테고리 분류 실패] ${first.displayName}: ${catErr.message}`);
        }
      }

      // 6-2. VN 상품명 사전 번역 (KR 마켓이고 환율이 있을 때만)
      // "ENGLISH TITLE 한국어제목" 형태일 경우 한국어 부분만 추출하여 번역
      let vnDisplayName: string | undefined;
      if (country === "KR" && exchangeRate) {
        const koMatch = first.displayName.match(/[\uAC00-\uD7AF\u3131-\u318E].*/);
        const titleForTranslation = koMatch ? koMatch[0].trim() : first.displayName;
        try {
          vnDisplayName = await translateProductTitle(titleForTranslation);
        } catch (transErr: any) {
          console.warn(`[VN 번역 실패] ${first.displayName}: ${transErr.message}`);
          vnDisplayName = first.displayName;
        }
      }

      // ── 7~12. KR + VN 모든 DB INSERT를 하나의 트랜잭션으로 처리 ──
      // KR 또는 VN 어느 쪽이라도 실패하면 전체 롤백됩니다.
      let txVnProductId: string | undefined;
      const productMeta = JSON.stringify({
        sku: first.sku || "",
        brand: first.brand || "",
        consumerPrice,
        salePrice,
        isSoldOut: false,
      });

      await db.transaction(async (tx) => {
        // ── 7. products ──
        await tx.execute(sql`
          INSERT INTO products (
            id, market_id, display_name, display_name_translations,
            display_price, currency, discount, discount_is_percentage,
            is_active, is_published, product_code, country,
            thumbnail_image, images, meta, search_vector, is_deleted
          ) VALUES (
            ${productId}::bigint,
            ${marketId}::bigint,
            ${first.displayName},
            '[]'::jsonb,
            ${displayPrice},
            ${currency},
            ${discountInsert},
            ${discountIsPercentage},
            true,
            true,
            ${finalProductCode},
            ${country},
            ${JSON.stringify(thumbnailImage)}::jsonb,
            ${JSON.stringify(additionalImages)}::jsonb,
            ${productMeta}::jsonb,
            '',
            false
          )
        `);

        // ── 8. product_descriptions ──
        // description_data: { language, content, rendered_content[] }
        const descId = generateSnowflakeId();
        const descriptionData = JSON.stringify(
          buildDescriptionDataPayload(stitchedDescriptionHtml, descriptionRenderedChunks, language)
        );
        await tx.execute(sql`
          INSERT INTO product_descriptions (
            id, product_id, language, description_data, matter,
            manufacturing_company, manufacturing_country, warranty_options
          ) VALUES (
            ${descId}::bigint,
            ${productId}::bigint,
            ${language},
            ${descriptionData}::jsonb,
            ${first.material ?? ""},
            ${first.manufacturingCompany ?? ""},
            ${first.manufacturingCountry ?? ""},
            ${first.warrantyOptions ?? ""}
          )
        `);

        // ── 9. product_categories ──
        for (const catId of categoryIdsToInsert) {
          const pcId = generateSnowflakeId();
          await tx.execute(sql`
            INSERT INTO product_categories (id, product_id, category_id)
            VALUES (${pcId}::bigint, ${productId}::bigint, ${catId}::bigint)
            ON CONFLICT DO NOTHING
          `);
        }

        // ── 10. 옵션 & 배리언트 ──
        const FIXED_STOCK = 10000;
        const baseSku = first.sku || productId;
        const opt1Name = first.option1Name?.trim() || "";
        const opt2Name = first.option2Name?.trim() || "";
        const hasOption1 = !!(opt1Name && first.option1Values?.trim());

        if (hasOption1) {
          const opt1Values = first.option1Values!
            .split(/[,，]/)
            .map((v) => v.trim())
            .filter(Boolean);

          const opt1Type = /색상|color/i.test(opt1Name) ? "color" : "etc";
          const option1Id = generateSnowflakeId();
          await tx.execute(sql`
            INSERT INTO product_options (id, product_id, type, name, position)
            VALUES (${option1Id}::bigint, ${productId}::bigint, ${opt1Type}, ${opt1Name}, 0)
          `);

          const opt1ValueIds: string[] = [];
          for (const [i, val] of opt1Values.entries()) {
            const vid = generateSnowflakeId();
            opt1ValueIds.push(vid);
            await tx.execute(sql`
              INSERT INTO product_option_values (id, option_id, value, position)
              VALUES (${vid}::bigint, ${option1Id}::bigint, ${val}, ${i})
            `);
          }

          let opt2Values: string[] = [];
          const opt2ValueIds: string[] = [];

          if (opt2Name && first.option2Values?.trim()) {
            opt2Values = first.option2Values
              .split(/[,，]/)
              .map((v) => v.trim())
              .filter(Boolean);

            const opt2Type = /사이즈|size/i.test(opt2Name) ? "size" : "etc";
            const option2Id = generateSnowflakeId();
            await tx.execute(sql`
              INSERT INTO product_options (id, product_id, type, name, position)
              VALUES (${option2Id}::bigint, ${productId}::bigint, ${opt2Type}, ${opt2Name}, 1)
            `);

            for (const [i, val] of opt2Values.entries()) {
              const vid = generateSnowflakeId();
              opt2ValueIds.push(vid);
              await tx.execute(sql`
                INSERT INTO product_option_values (id, option_id, value, position)
                VALUES (${vid}::bigint, ${option2Id}::bigint, ${val}, ${i})
              `);
            }
          }

          if (opt2ValueIds.length > 0) {
            let variantIdx = 0;
            for (const [i1, v1Id] of opt1ValueIds.entries()) {
              for (const [i2, v2Id] of opt2ValueIds.entries()) {
                const variantId = generateSnowflakeId();
                const variantSku = `${baseSku}-${++variantIdx}`;
                const variantMeta = JSON.stringify({
                  options: { [opt1Name]: opt1Values[i1], [opt2Name]: opt2Values[i2] },
                  additional_fees: 0,
                });
                await tx.execute(sql`
                  INSERT INTO product_variants (id, product_id, sku, stock, is_active, is_published, meta)
                  VALUES (${variantId}::bigint, ${productId}::bigint, ${variantSku}, ${FIXED_STOCK}, true, true, ${variantMeta}::jsonb)
                `);
                await tx.execute(sql`
                  INSERT INTO product_variant_options (id, variant_id, value_id)
                  VALUES (${generateSnowflakeId()}::bigint, ${variantId}::bigint, ${v1Id}::bigint)
                `);
                await tx.execute(sql`
                  INSERT INTO product_variant_options (id, variant_id, value_id)
                  VALUES (${generateSnowflakeId()}::bigint, ${variantId}::bigint, ${v2Id}::bigint)
                `);
              }
            }
          } else {
            for (const [i1, v1Id] of opt1ValueIds.entries()) {
              const variantId = generateSnowflakeId();
              const variantSku = `${baseSku}-${i1 + 1}`;
              const variantMeta = JSON.stringify({
                options: { [opt1Name]: opt1Values[i1] },
                additional_fees: 0,
              });
              await tx.execute(sql`
                INSERT INTO product_variants (id, product_id, sku, stock, is_active, is_published, meta)
                VALUES (${variantId}::bigint, ${productId}::bigint, ${variantSku}, ${FIXED_STOCK}, true, true, ${variantMeta}::jsonb)
              `);
              await tx.execute(sql`
                INSERT INTO product_variant_options (id, variant_id, value_id)
                VALUES (${generateSnowflakeId()}::bigint, ${variantId}::bigint, ${v1Id}::bigint)
              `);
            }
          }
        } else {
          const variantId = generateSnowflakeId();
          const variantSku = first.sku || `${productId}-default`;
          await tx.execute(sql`
            INSERT INTO product_variants (id, product_id, sku, stock, is_active, is_published, meta)
            VALUES (${variantId}::bigint, ${productId}::bigint, ${variantSku}, ${FIXED_STOCK}, true, true, '{"options":{},"additional_fees":0}'::jsonb)
          `);
        }

        // ── 12. KR이면 동일 트랜잭션 안에서 VN 클론 ──
        // VN 실패 → throw → 전체 롤백 (KR도 취소)
        if (country === "KR" && exchangeRate) {
          const { vnProductId: clonedVnId } = await cloneProductToVNWithTx(
            tx,
            productId,
            {} as any,
            marketId,
            "",
            exchangeRate,
            vnDisplayName
          );
          txVnProductId = clonedVnId;
          console.log(`[upload-products] VN 클론 완료: KR=${productId} → VN=${txVnProductId}`);
        }
      }); // transaction end — KR 또는 VN 실패 시 전체 ROLLBACK

      results.push({ productCode, success: true, productId, vnProductId: txVnProductId } as any);
      succeeded = true;
      break; // 성공 → 재시도 루프 탈출
    } catch (err: any) {
      lastError = err;
      if (attempt < MAX_RETRIES) {
        console.warn(`[upload-products] ${productCode} 시도 ${attempt}/${MAX_RETRIES} 실패 (재시도): ${err.message}`);
        await new Promise((r) => setTimeout(r, 1000 * attempt)); // 1s, 2s 대기
      }
    }
    } // retry loop end

    if (!succeeded) {
      console.error(`[upload-products] ${productCode} ${MAX_RETRIES}회 모두 실패:`, lastError?.message);
      results.push({ productCode, success: false, error: lastError?.message ?? "알 수 없는 오류" });
    }
  }
  } finally {
    await browserHolder.current?.close();
    browserHolder.current = null;
  }

  return NextResponse.json({
    results,
    successCount: results.filter((r) => r.success).length,
    failCount: results.filter((r) => !r.success).length,
  });
}
