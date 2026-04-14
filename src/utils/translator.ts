/**
 * 번역 유틸리티
 *
 * - translateToVietnamese     : GCP Cloud Translation API (일반 텍스트)
 * - translateHTMLToVietnamese : GCP Cloud Translation API (HTML 형식 유지)
 * - translateProductTitle     : Gemini Developer API만 (GEMINI_API_KEY / GOOGLE_GENERATIVE_AI_API_KEY)
 *
 * Gemini: `generativelanguage.googleapis.com` + API 키 (Vertex 미사용)
 *
 * 모든 번역 결과는 Upstash Redis에 7일 캐시됩니다.
 */

import { getGCPAccessToken } from './gcp-auth';
import { redis } from './redis';

const PROJECT_ID = process.env.GCP_PROJECT_ID;

/** Google AI Studio / Gemini Developer API — https://aistudio.google.com/apikey */
function geminiDeveloperApiKey(): string | null {
  const raw =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
    process.env.GOOGLE_AI_API_KEY?.trim() ||
    null;
  if (!raw) return null;
  return raw.replace(/^["']+|["']+$/g, "");
}

/**
 * Gemini Developer API 모델 ID (generativelanguage, ai.google.dev 기준).
 * 2.0/일부 1.5 모델은 단계적 종료로 404가 날 수 있어 2.5 안정 모델을 우선합니다.
 * 단일 모델 고정: `.env`에 `GEMINI_MODEL=gemini-2.5-flash` 등.
 */
const GEMINI_DEVELOPER_MODEL_DEFAULTS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
] as const;

function geminiDeveloperModelCandidates(): string[] {
  const override = process.env.GEMINI_MODEL?.trim();
  const seen = new Set<string>();
  const out: string[] = [];
  if (override) {
    seen.add(override);
    out.push(override);
  }
  for (const m of GEMINI_DEVELOPER_MODEL_DEFAULTS) {
    if (seen.has(m)) continue;
    seen.add(m);
    out.push(m);
  }
  return out;
}

/**
 * Gemini Developer API (generativelanguage.googleapis.com + GEMINI_API_KEY)
 */
async function geminiDeveloperGenerateContent(payload: {
  contents: unknown[];
  generationConfig: { temperature?: number; maxOutputTokens?: number };
}): Promise<Response | null> {
  const key = geminiDeveloperApiKey();
  if (!key) return null;

  const body = JSON.stringify(payload);
  let last: Response | null = null;

  for (const model of geminiDeveloperModelCandidates()) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    last = res;
    if (res.ok) {
      console.warn(`[Gemini] GEMINI_API_KEY 사용 (모델: ${model})`);
      return res;
    }
    if (res.status !== 404) {
      const t = await res.text();
      console.warn(`[Gemini] Developer API ${model} ${res.status}: ${t.slice(0, 280)}`);
      return res;
    }
  }
  console.warn(
    `[Gemini] Developer API에서 사용 가능한 모델을 찾지 못했습니다(전부 404). GEMINI_MODEL 또는 ai.google.dev 모델 목록을 확인하세요.`
  );
  return last;
}

/** translateProductTitle / classifyProductCategory — Gemini Developer API만 */
async function generateContentGemini(payload: {
  contents: unknown[];
  generationConfig: { temperature?: number; maxOutputTokens?: number };
}): Promise<Response> {
  if (!geminiDeveloperApiKey()) {
    return new Response(
      JSON.stringify({
        error: {
          code: 503,
          message: 'GEMINI_API_KEY(또는 GOOGLE_GENERATIVE_AI_API_KEY)가 설정되지 않았습니다.',
          status: 'UNAVAILABLE',
        },
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const res = await geminiDeveloperGenerateContent(payload);
  return res ?? new Response(
    JSON.stringify({
      error: {
        code: 503,
        message: 'Gemini Developer API 호출 실패',
        status: 'UNAVAILABLE',
      },
    }),
    { status: 503, headers: { 'Content-Type': 'application/json' } }
  );
}

// 번역 캐시 TTL: 7일 (초)
const CACHE_TTL = 60 * 60 * 24 * 7;

// Redis 캐시 키: Base64 처음 120자로 유일성 확보 (키 과잉 방지)
function cacheKey(prefix: string, text: string): string {
  const b64 = Buffer.from(text).toString('base64').slice(0, 120);
  return `tr:${prefix}:${b64}`;
}

/** Redis에서 캐시 조회 (실패 시 null 반환) */
async function getCache(key: string): Promise<string | null> {
  try {
    return await redis.get<string>(key);
  } catch {
    return null;
  }
}

/** Redis에 캐시 저장 (실패 시 무시) */
async function setCache(key: string, value: string): Promise<void> {
  try {
    await redis.set(key, value, { ex: CACHE_TTL });
  } catch {
    // 캐시 저장 실패는 치명적이지 않으므로 무시
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GCP Cloud Translation API (REST v3)
// ─────────────────────────────────────────────────────────────────────────────

async function callTranslationAPI(text: string, mimeType: 'text/plain' | 'text/html'): Promise<string> {
  if (!PROJECT_ID) throw new Error('GCP_PROJECT_ID 환경변수가 설정되지 않았습니다.');

  const token = await getGCPAccessToken();

  const res = await fetch(
    `https://translation.googleapis.com/v3/projects/${PROJECT_ID}:translateText`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [text],
        sourceLanguageCode: 'ko',
        targetLanguageCode: 'vi',
        mimeType,
      }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`GCP Translation API 오류 (${res.status}): ${err}`);
  }

  const data = await res.json();
  return (data.translations?.[0]?.translatedText as string | undefined) ?? text;
}

/**
 * 임의 언어 → 한국어 번역 (복원용)
 */
export async function translateToKorean(text: string): Promise<string> {
  if (!text?.trim()) return text;
  if (!PROJECT_ID) throw new Error('GCP_PROJECT_ID 환경변수가 설정되지 않았습니다.');

  const token = await getGCPAccessToken();
  const res = await fetch(
    `https://translation.googleapis.com/v3/projects/${PROJECT_ID}:translateText`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [text],
        targetLanguageCode: 'ko',
        mimeType: 'text/plain',
      }),
    }
  );
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`GCP Translation API 오류 (${res.status}): ${err}`);
  }
  const data = await res.json();
  return (data.translations?.[0]?.translatedText as string | undefined) ?? text;
}

/**
 * 한국어 → 베트남어 번역 (일반 텍스트)
 */
export async function translateToVietnamese(text: string): Promise<string> {
  if (!text?.trim()) return text;

  const key = cacheKey('vi', text);
  const cached = await getCache(key);
  if (cached) return cached;

  const translated = await callTranslationAPI(text, 'text/plain');
  await setCache(key, translated);
  return translated;
}

/**
 * 한국어 → 베트남어 번역 (HTML 형식 보존)
 * 상품 상세설명 HTML에 사용
 */
export async function translateHTMLToVietnamese(html: string): Promise<string> {
  if (!html?.trim()) return html;

  const key = cacheKey('vi:html', html);
  const cached = await getCache(key);
  if (cached) return cached;

  const translated = await callTranslationAPI(html, 'text/html');
  await setCache(key, translated);
  return translated;
}

// ─────────────────────────────────────────────────────────────────────────────
// Gemini – 카테고리 분류
// ─────────────────────────────────────────────────────────────────────────────

type GenderPrefix = 'women' | 'men' | 'beauty';

export type CategoryClassificationResult = {
  level1: string | null;
  level2: string | null;
};

/**
 * 성별 prefix → 사용 가능한 level-1 카테고리 목록
 */
const CATEGORY_OPTIONS: Record<GenderPrefix, { tag: string; desc: string }[]> = {
  women: [
    { tag: 'women:tops',               desc: '여성 상의 (티셔츠, 니트, 블라우스, 맨투맨, 후드 등)' },
    { tag: 'women:bottoms',            desc: '여성 하의 (바지, 스커트, 청바지, 레깅스 등)' },
    { tag: 'women:outerwear',          desc: '여성 아우터 (코트, 점퍼, 재킷, 패딩, 가디건 등)' },
    { tag: 'women:onepiece',           desc: '여성 원피스 / 드레스' },
    { tag: 'women:set',                desc: '여성 세트 (상하의 세트, 투피스 등)' },
    { tag: 'women:shoes',              desc: '여성 신발 (스니커즈, 힐, 부츠, 샌들 등)' },
    { tag: 'women:bags',               desc: '여성 가방 (숄더백, 크로스백, 백팩, 클러치, 지갑 등)' },
    { tag: 'women:accessories',        desc: '여성 액세서리 (모자, 귀걸이, 목걸이, 반지, 벨트, 스카프 등)' },
    { tag: 'women:underwear;loungewear', desc: '여성 속옷 / 홈웨어 / 파자마' },
    { tag: 'women:sports;leisure',     desc: '여성 스포츠 / 레저 의류' },
    { tag: 'women:kids',               desc: '아동 여아 의류' },
  ],
  men: [
    { tag: 'men:tops',                 desc: '남성 상의 (티셔츠, 니트, 맨투맨, 후드, 셔츠 등)' },
    { tag: 'men:bottoms',              desc: '남성 하의 (바지, 청바지, 반바지 등)' },
    { tag: 'men:outerwear',            desc: '남성 아우터 (코트, 점퍼, 재킷, 패딩 등)' },
    { tag: 'men:set',                  desc: '남성 세트 의류' },
    { tag: 'men:shoes',                desc: '남성 신발' },
    { tag: 'men:bags',                 desc: '남성 가방 / 지갑' },
    { tag: 'men:accessories',          desc: '남성 액세서리 (모자, 벨트 등)' },
    { tag: 'men:underwear;loungewear', desc: '남성 속옷 / 홈웨어' },
    { tag: 'men:sports;leisure',       desc: '남성 스포츠 / 레저' },
    { tag: 'men:kids',                 desc: '아동 남아 의류' },
  ],
  beauty: [
    { tag: 'beauty:skin_care',   desc: '스킨케어 (토너, 에센스, 크림, 세럼 등)' },
    { tag: 'beauty:makeup',      desc: '메이크업 (파운데이션, 립스틱, 아이섀도 등)' },
    { tag: 'beauty:nail',        desc: '네일 (네일아트, 매니큐어 등)' },
    { tag: 'beauty:tool',        desc: '뷰티 도구 (브러시, 퍼프, 화장품 도구 등)' },
    { tag: 'beauty:fragrance',   desc: '향수 / 방향제' },
    { tag: 'beauty:hair_care',   desc: '헤어케어 (샴푸, 트리트먼트, 헤어에센스 등)' },
    { tag: 'beauty:body_care',   desc: '바디케어 (로션, 바디워시, 선크림 등)' },
    { tag: 'beauty:set',         desc: '뷰티 세트 / 기획세트' },
  ],
};

/** level-1 tag → level-2 소분류 목록 */
const SUB_CATEGORY_OPTIONS: Record<string, { tag: string; desc: string }[]> = {
  'women:tops': [
    { tag: 'women:tops:knit;sweater',        desc: '니트/스웨터' },
    { tag: 'women:tops:sweatshirt',          desc: '맨투맨' },
    { tag: 'women:tops:hoodie',              desc: '후드 티셔츠' },
    { tag: 'women:tops:shirt;blouse',        desc: '셔츠/블라우스' },
    { tag: 'women:tops:tshirt;long_sleeve',  desc: '긴소매 티셔츠' },
    { tag: 'women:tops:tshirt;short_sleeve', desc: '반소매 티셔츠' },
    { tag: 'women:tops:tshirt;polo',         desc: '폴로 티셔츠' },
    { tag: 'women:tops:tshirt;sleeveless',   desc: '민소매/나시' },
    { tag: 'women:tops:other',               desc: '기타 상의' },
  ],
  'women:bottoms': [
    { tag: 'women:bottoms:denim',           desc: '청바지/데님' },
    { tag: 'women:bottoms:training;jogger', desc: '트레이닝/조거팬츠' },
    { tag: 'women:bottoms:cotton',          desc: '면바지/코튼팬츠' },
    { tag: 'women:bottoms:slacks',          desc: '슬랙스' },
    { tag: 'women:bottoms:shorts',          desc: '반바지/쇼츠' },
    { tag: 'women:bottoms:leggings',        desc: '레깅스' },
    { tag: 'women:bottoms:other',           desc: '기타 하의' },
  ],
  'women:outerwear': [
    { tag: 'women:outerwear:hoodie_zip_up', desc: '후드 집업' },
    { tag: 'women:outerwear:cardigan',      desc: '가디건' },
    { tag: 'women:outerwear:jacket',        desc: '재킷/점퍼' },
    { tag: 'women:outerwear:coat',          desc: '코트' },
    { tag: 'women:outerwear:mustang',       desc: '무스탕/가죽아우터' },
    { tag: 'women:outerwear:fleece',        desc: '플리스/후리스' },
    { tag: 'women:outerwear:long_padding',  desc: '롱패딩' },
    { tag: 'women:outerwear:short_padding', desc: '숏패딩' },
    { tag: 'women:outerwear:padding_vest',  desc: '패딩 조끼' },
    { tag: 'women:outerwear:other',         desc: '기타 아우터' },
  ],
  'women:onepiece': [
    { tag: 'women:onepiece:mini', desc: '미니 원피스' },
    { tag: 'women:onepiece:long', desc: '롱/미디 원피스' },
  ],
  'women:shoes': [
    { tag: 'women:shoes:sneakers',          desc: '스니커즈' },
    { tag: 'women:shoes:padding;fur',       desc: '패딩/퍼 신발' },
    { tag: 'women:shoes:boots;walker',      desc: '부츠/워커' },
    { tag: 'women:shoes:dress_shoes',       desc: '구두/힐' },
    { tag: 'women:shoes:sandals;slippers',  desc: '샌들/슬리퍼' },
    { tag: 'women:shoes:athletic',          desc: '운동화' },
    { tag: 'women:shoes:accessories',       desc: '신발 액세서리' },
  ],
  'women:bags': [
    { tag: 'women:bags:messenger;cross',    desc: '메신저/크로스백' },
    { tag: 'women:bags:shoulder',           desc: '숄더백' },
    { tag: 'women:bags:backpack',           desc: '백팩' },
    { tag: 'women:bags:tote',               desc: '토트백' },
    { tag: 'women:bags:eco',                desc: '에코백' },
    { tag: 'women:bags:boston;duffle',      desc: '보스턴/더플백' },
    { tag: 'women:bags:waist',              desc: '웨이스트백/힙색' },
    { tag: 'women:bags:pouch',              desc: '파우치' },
    { tag: 'women:bags:briefcase',          desc: '브리프케이스' },
    { tag: 'women:bags:clutch',             desc: '클러치' },
    { tag: 'women:bags;wallet',             desc: '지갑' },
    { tag: 'women:bags:accessories',        desc: '가방 액세서리' },
  ],
  'women:accessories': [
    { tag: 'women:accessories:hat',                desc: '모자' },
    { tag: 'women:accessories:muffler',            desc: '머플러/스카프' },
    { tag: 'women:accessories:jewelry',            desc: '주얼리 (귀걸이, 목걸이, 반지 등)' },
    { tag: 'women:accessories:socks;legwear',      desc: '양말/레그웨어' },
    { tag: 'women:accessories:sunglasses;eyewear', desc: '선글라스/안경' },
    { tag: 'women:accessories:watch',              desc: '시계' },
    { tag: 'women:accessories:belt',               desc: '벨트' },
    { tag: 'women:accessories:other',              desc: '기타 액세서리' },
  ],
  'women:underwear;loungewear': [
    { tag: 'women:underwear;loungewear:home',   desc: '홈웨어/파자마' },
    { tag: 'women:underwear;loungewear:top',    desc: '속옷 상의/브라' },
    { tag: 'women:underwear;loungewear:bottom', desc: '속옷 하의/팬티' },
    { tag: 'women:underwear;loungewear:set',    desc: '속옷/홈웨어 세트' },
  ],
  'women:sports;leisure': [
    { tag: 'women:sports;leisure:tops',               desc: '스포츠 상의' },
    { tag: 'women:sports;leisure:outerwear',          desc: '스포츠 아우터' },
    { tag: 'women:sports;leisure:set',                desc: '스포츠 세트' },
    { tag: 'women:sports;leisure:bottoms',            desc: '스포츠 하의' },
    { tag: 'women:sports;leisure:skirt',              desc: '스포츠 스커트' },
    { tag: 'women:sports;leisure:dress',              desc: '스포츠 원피스' },
    { tag: 'women:sports;leisure:swimwear;beachwear', desc: '수영복/비치웨어' },
    { tag: 'women:sports;leisure:shoes',              desc: '스포츠 신발' },
    { tag: 'women:sports;leisure:equipment',          desc: '스포츠 장비' },
    { tag: 'women:sports;leisure:bags',               desc: '스포츠 가방' },
    { tag: 'women:sports;leisure:accessories',        desc: '스포츠 액세서리' },
    { tag: 'women:sports;leisure:hat',                desc: '스포츠 모자' },
  ],
  'women:kids': [
    { tag: 'women:kids:tops',                desc: '아동 상의' },
    { tag: 'women:kids:outerwear',           desc: '아동 아우터' },
    { tag: 'women:kids:shoes',               desc: '아동 신발' },
    { tag: 'women:kids:bottoms',             desc: '아동 하의' },
    { tag: 'women:kids:dress;skirt',         desc: '아동 원피스/스커트' },
    { tag: 'women:kids:set',                 desc: '아동 세트' },
    { tag: 'women:kids:under_12_months',     desc: '12개월 미만 유아' },
    { tag: 'women:kids:underwear;loungewear', desc: '아동 속옷/홈웨어' },
    { tag: 'women:kids:bags;wallet',         desc: '아동 가방/지갑' },
    { tag: 'women:kids:hat',                 desc: '아동 모자' },
    { tag: 'women:kids:accessories',         desc: '아동 액세서리' },
  ],
  'men:tops': [
    { tag: 'men:tops:knit;sweater',        desc: '니트/스웨터' },
    { tag: 'men:tops:sweatshirt',          desc: '맨투맨' },
    { tag: 'men:tops:hoodie',              desc: '후드 티셔츠' },
    { tag: 'men:tops:shirt;blouse',        desc: '셔츠' },
    { tag: 'men:tops:tshirt;long_sleeve',  desc: '긴소매 티셔츠' },
    { tag: 'men:tops:tshirt;short_sleeve', desc: '반소매 티셔츠' },
    { tag: 'men:tops:tshirt;polo',         desc: '폴로 티셔츠' },
    { tag: 'men:tops:tshirt;sleeveless',   desc: '민소매/나시' },
    { tag: 'men:tops:other',               desc: '기타 상의' },
  ],
  'men:bottoms': [
    { tag: 'men:bottoms:denim',           desc: '청바지/데님' },
    { tag: 'men:bottoms:training;jogger', desc: '트레이닝/조거팬츠' },
    { tag: 'men:bottoms:cotton',          desc: '면바지/코튼팬츠' },
    { tag: 'men:bottoms:slacks',          desc: '슬랙스' },
    { tag: 'men:bottoms:shorts',          desc: '반바지/쇼츠' },
    { tag: 'men:bottoms:leggings',        desc: '레깅스' },
    { tag: 'men:bottoms:other',           desc: '기타 하의' },
  ],
  'men:outerwear': [
    { tag: 'men:outerwear:hoodie_zip_up', desc: '후드 집업' },
    { tag: 'men:outerwear:cardigan',      desc: '가디건' },
    { tag: 'men:outerwear:jacket',        desc: '재킷/점퍼' },
    { tag: 'men:outerwear:coat',          desc: '코트' },
    { tag: 'men:outerwear:vest',          desc: '조끼/베스트' },
    { tag: 'men:outerwear:short_padding', desc: '숏패딩' },
    { tag: 'men:outerwear:long_padding',  desc: '롱패딩' },
    { tag: 'men:outerwear:padding_vest',  desc: '패딩 조끼' },
    { tag: 'men:outerwear:fleece',        desc: '플리스/후리스' },
    { tag: 'men:outerwear:mustang',       desc: '무스탕/가죽아우터' },
    { tag: 'men:outerwear:other',         desc: '기타 아우터' },
  ],
  'men:shoes': [
    { tag: 'men:shoes:sneakers',          desc: '스니커즈' },
    { tag: 'men:shoes:padding;fur',       desc: '패딩/퍼 신발' },
    { tag: 'men:shoes:boots;walker',      desc: '부츠/워커' },
    { tag: 'men:shoes:dress_shoes',       desc: '구두' },
    { tag: 'men:shoes:sandals;slippers',  desc: '샌들/슬리퍼' },
    { tag: 'men:shoes:athletic',          desc: '운동화' },
    { tag: 'men:shoes:accessories',       desc: '신발 액세서리' },
    { tag: 'men:shoes:other',             desc: '기타 신발' },
  ],
  'men:bags': [
    { tag: 'men:bags:messenger;cross',    desc: '메신저/크로스백' },
    { tag: 'men:bags:shoulder',           desc: '숄더백' },
    { tag: 'men:bags:backpack',           desc: '백팩' },
    { tag: 'men:bags:tote',               desc: '토트백' },
    { tag: 'men:bags:eco',                desc: '에코백' },
    { tag: 'men:bags:boston;duffle',      desc: '보스턴/더플백' },
    { tag: 'men:bags:waist',              desc: '웨이스트백/힙색' },
    { tag: 'men:bags:pouch',              desc: '파우치' },
    { tag: 'men:bags:briefcase',          desc: '브리프케이스' },
    { tag: 'men:bags:carrier',            desc: '캐리어' },
    { tag: 'men:bags:clutch',             desc: '클러치' },
    { tag: 'men:bags;wallet',             desc: '지갑' },
    { tag: 'men:bags:accessories',        desc: '가방 액세서리' },
  ],
  'men:accessories': [
    { tag: 'men:accessories:hat',                desc: '모자' },
    { tag: 'men:accessories:muffler',            desc: '머플러/스카프' },
    { tag: 'men:accessories:jewelry',            desc: '주얼리' },
    { tag: 'men:accessories:socks;legwear',      desc: '양말/레그웨어' },
    { tag: 'men:accessories:sunglasses;eyewear', desc: '선글라스/안경' },
    { tag: 'men:accessories:watch',              desc: '시계' },
    { tag: 'men:accessories:belt',               desc: '벨트' },
    { tag: 'men:accessories:other',              desc: '기타 액세서리' },
  ],
  'men:underwear;loungewear': [
    { tag: 'men:underwear;loungewear:home',      desc: '홈웨어/파자마' },
    { tag: 'men:underwear;loungewear:underwear', desc: '속옷' },
  ],
  'men:sports;leisure': [
    { tag: 'men:sports;leisure:tops',               desc: '스포츠 상의' },
    { tag: 'men:sports;leisure:outerwear',          desc: '스포츠 아우터' },
    { tag: 'men:sports;leisure:set',                desc: '스포츠 세트' },
    { tag: 'men:sports;leisure:bottoms',            desc: '스포츠 하의' },
    { tag: 'men:sports;leisure:swimwear;beachwear', desc: '수영복/비치웨어' },
    { tag: 'men:sports;leisure:shoes',              desc: '스포츠 신발' },
    { tag: 'men:sports;leisure:equipment',          desc: '스포츠 장비' },
    { tag: 'men:sports;leisure:bags',               desc: '스포츠 가방' },
    { tag: 'men:sports;leisure:accessories',        desc: '스포츠 액세서리' },
    { tag: 'men:sports;leisure:hat',                desc: '스포츠 모자' },
  ],
  'men:kids': [
    { tag: 'men:kids:tops',                desc: '아동 상의' },
    { tag: 'men:kids:outerwear',           desc: '아동 아우터' },
    { tag: 'men:kids:shoes',               desc: '아동 신발' },
    { tag: 'men:kids:bottoms',             desc: '아동 하의' },
    { tag: 'men:kids:set',                 desc: '아동 세트' },
    { tag: 'men:kids:under_12_months',     desc: '12개월 미만 유아' },
    { tag: 'men:kids:underwear;loungewear', desc: '아동 속옷/홈웨어' },
    { tag: 'men:kids:bags;wallet',         desc: '아동 가방/지갑' },
    { tag: 'men:kids:hat',                 desc: '아동 모자' },
    { tag: 'men:kids:accessories',         desc: '아동 액세서리' },
  ],
  'beauty:skin_care': [
    { tag: 'beauty:skin_care:facial_care', desc: '페이셜 케어 (토너, 에센스, 크림, 세럼, 마스크팩 등)' },
    { tag: 'beauty:skin_care:cleansing',   desc: '클렌징 (폼클렌저, 클렌징오일, 미셀라워터 등)' },
  ],
  'beauty:makeup': [
    { tag: 'beauty:makeup:base_makeup',   desc: '베이스 메이크업 (파운데이션, 쿠션, BB/CC크림 등)' },
    { tag: 'beauty:makeup:eye_makeup',    desc: '아이 메이크업 (아이섀도, 마스카라, 아이라이너 등)' },
    { tag: 'beauty:makeup:lip_makeup',    desc: '립 메이크업 (립스틱, 립글로스, 립틴트 등)' },
    { tag: 'beauty:makeup:cheek_contour', desc: '치크/컨투어 (블러셔, 하이라이터, 쉐이딩 등)' },
  ],
  'beauty:nail': [
    { tag: 'beauty:nail:nail_art',  desc: '네일아트 (젤네일, 네일스티커 등)' },
    { tag: 'beauty:nail:nail_care', desc: '네일케어 (큐티클 오일, 베이스코트 등)' },
    { tag: 'beauty:nail:nail_tool', desc: '네일 도구' },
  ],
  'beauty:tool': [
    { tag: 'beauty:tool:makeup_tool', desc: '메이크업 도구 (브러시, 스펀지, 퍼프 등)' },
    { tag: 'beauty:tool:care_tool',   desc: '케어 도구 (클렌징 기기, 피부 관리 기기 등)' },
    { tag: 'beauty:tool:nail_tool',   desc: '네일 도구' },
  ],
  'beauty:fragrance': [
    { tag: 'beauty:fragrance:body_fragrance', desc: '향수/바디 향료' },
    { tag: 'beauty:fragrance:home_fragrance', desc: '홈 향료 (디퓨저, 캔들 등)' },
  ],
  'beauty:hair_care': [
    { tag: 'beauty:hair_care:basic_care',  desc: '기본 헤어케어 (샴푸, 트리트먼트, 컨디셔너 등)' },
    { tag: 'beauty:hair_care:styling',     desc: '헤어 스타일링 (왁스, 스프레이, 에센스 등)' },
    { tag: 'beauty:hair_care:scalp_care',  desc: '두피 케어' },
  ],
  'beauty:body_care': [
    { tag: 'beauty:body_care:body_moisture', desc: '바디 보습 (로션, 크림, 오일 등)' },
    { tag: 'beauty:body_care:hand_foot',     desc: '핸드/풋 케어' },
    { tag: 'beauty:body_care:special_care',  desc: '바디 스페셜 케어 (선크림, 바디스크럽 등)' },
  ],
  'beauty:set': [
    { tag: 'beauty:set:collection', desc: '뷰티 기획세트' },
  ],
};

/** Gemini 응답에서 tag 문자열 추출 (따옴표·줄바꿈·백틱 허용) */
function matchCategoryFromGeminiOutput(
  raw: string,
  options: { tag: string }[]
): string | null {
  const cleaned = raw
    .replace(/^\s+|\s+$/g, '')
    .replace(/^[`'"""]+|[`'"""]+$/g, '');
  const firstLine = cleaned.split(/\r?\n/)[0]?.trim() ?? '';
  if (options.some((o) => o.tag === firstLine)) return firstLine;
  for (const o of options) {
    if (firstLine.includes(o.tag)) return o.tag;
  }
  const tick = /`([^`]+)`/.exec(firstLine);
  if (tick) {
    const t = tick[1].trim();
    if (options.some((o) => o.tag === t)) return t;
  }
  return null;
}

/** 상품명 키워드로 level-1 tag 추정 */
function inferCategoryHeuristic(
  productName: string,
  genderPrefix: GenderPrefix
): string | null {
  const n = productName.toLowerCase();
  const allowed = new Set(CATEGORY_OPTIONS[genderPrefix].map((o) => o.tag));

  type Rule = { tag: string; keys: string[] };
  const women: Rule[] = [
    { tag: 'women:kids', keys: ['아동', '키즈', '주니어'] },
    { tag: 'women:shoes', keys: ['신발', '스니커', '운동화', '힐', '부츠', '샌들', '슬리퍼', '로퍼', '워커', '뮬'] },
    { tag: 'women:bags', keys: ['가방', '백팩', '클러치', '크로스', '숄더', '토트', '파우치', '에코백', '지갑'] },
    { tag: 'women:onepiece', keys: ['원피스', '드레스', 'ops'] },
    { tag: 'women:set', keys: ['투피스', '상하의 세트', '셋업'] },
    { tag: 'women:outerwear', keys: ['코트', '패딩', '점퍼', '재킷', '아우터', '가디건', '자켓', '블루종', '후리스', '바람막이'] },
    { tag: 'women:bottoms', keys: ['바지', '팬츠', '청바지', '데님', '스커트', '치마', '레깅스', '반바지', '슬랙스'] },
    { tag: 'women:underwear;loungewear', keys: ['속옷', '브라', '팬티', '란제리', '파자마', '홈웨어', '잠옷'] },
    { tag: 'women:sports;leisure', keys: ['스포츠', '레저', '요가', '트레이닝', '운동복', '짐웨어'] },
    { tag: 'women:accessories', keys: ['모자', '벨트', '스카프', '장갑', '양말', '귀걸이', '목걸이', '반지', '액세서리', '시계'] },
    { tag: 'women:tops', keys: ['니트', '티셔츠', '블라우스', '맨투맨', '후드', '탑', '셔츠', '긴팔', '반팔', '민소매', '슬리브', '크롭'] },
  ];
  const men: Rule[] = [
    { tag: 'men:kids', keys: ['아동', '키즈', '주니어'] },
    { tag: 'men:shoes', keys: ['신발', '스니커', '운동화', '부츠', '샌들', '슬리퍼', '로퍼', '워커'] },
    { tag: 'men:bags', keys: ['가방', '백팩', '클러치', '크로스', '숄더', '브리프케이스', '지갑'] },
    { tag: 'men:set', keys: ['세트', '셋업', '투피스'] },
    { tag: 'men:outerwear', keys: ['코트', '패딩', '점퍼', '재킷', '아우터', '가디건', '자켓', '블루종', '후리스'] },
    { tag: 'men:bottoms', keys: ['바지', '팬츠', '청바지', '데님', '반바지', '슬랙스'] },
    { tag: 'men:underwear;loungewear', keys: ['속옷', '브리프', '팬티', '홈웨어', '파자마'] },
    { tag: 'men:sports;leisure', keys: ['스포츠', '레저', '운동복', '트레이닝'] },
    { tag: 'men:accessories', keys: ['모자', '벨트', '넥타이', '양말', '시계', '액세서리'] },
    { tag: 'men:tops', keys: ['니트', '티셔츠', '맨투맨', '후드', '셔츠', '긴팔', '반팔', '민소매', '탑'] },
  ];
  const beauty: Rule[] = [
    { tag: 'beauty:nail', keys: ['네일', '매니큐어'] },
    { tag: 'beauty:fragrance', keys: ['향수'] },
    { tag: 'beauty:hair_care', keys: ['샴푸', '트리트먼트', '헤어', '린스', '염색'] },
    { tag: 'beauty:body_care', keys: ['바디워시', '바디로션', '선크림', '선블록'] },
    { tag: 'beauty:tool', keys: ['브러시', '퍼프', '화장 도구', '클렌징 도구'] },
    { tag: 'beauty:makeup', keys: ['립', '파운데이션', '아이섀도', '마스카라', '메이크업', '팩트', '쿠션'] },
    { tag: 'beauty:skin_care', keys: ['토너', '에센스', '크림', '세럼', '스킨', '로션', '클렌징', '세안', '마스크팩'] },
    { tag: 'beauty:set', keys: ['기획세트', '세트'] },
  ];

  const rules =
    genderPrefix === 'women' ? women : genderPrefix === 'men' ? men : beauty;
  for (const r of rules) {
    if (!allowed.has(r.tag)) continue;
    if (r.keys.some((k) => n.includes(k))) return r.tag;
  }
  if (genderPrefix === 'women' && allowed.has('women:tops')) return 'women:tops';
  if (genderPrefix === 'men' && allowed.has('men:tops')) return 'men:tops';
  if (genderPrefix === 'beauty' && allowed.has('beauty:skin_care')) return 'beauty:skin_care';
  return null;
}

/** 상품명 키워드로 level-2 tag 추정 */
function inferSubCategoryHeuristic(productName: string, level1Tag: string): string | null {
  const n = productName.toLowerCase();
  const subs = SUB_CATEGORY_OPTIONS[level1Tag];
  if (!subs || subs.length === 0) return null;
  const allowed = new Set(subs.map((s) => s.tag));

  type Rule = { tag: string; keys: string[] };
  let rules: Rule[] = [];

  if (level1Tag === 'women:tops' || level1Tag === 'men:tops') {
    const p = level1Tag;
    rules = [
      { tag: `${p}:knit;sweater`,        keys: ['니트', '스웨터', '울', '캐시미어'] },
      { tag: `${p}:sweatshirt`,           keys: ['맨투맨', '스웨트셔츠'] },
      { tag: `${p}:hoodie`,               keys: ['후드', '후디'] },
      { tag: `${p}:shirt;blouse`,         keys: ['셔츠', '블라우스'] },
      { tag: `${p}:tshirt;long_sleeve`,   keys: ['긴팔', '긴소매', '롱슬리브'] },
      { tag: `${p}:tshirt;polo`,          keys: ['폴로'] },
      { tag: `${p}:tshirt;sleeveless`,    keys: ['민소매', '나시', '슬리브리스'] },
      { tag: `${p}:tshirt;short_sleeve`,  keys: ['반팔', '반소매', '티셔츠'] },
    ];
  } else if (level1Tag === 'women:bottoms' || level1Tag === 'men:bottoms') {
    const p = level1Tag;
    rules = [
      { tag: `${p}:denim`,            keys: ['청바지', '데님', '진'] },
      { tag: `${p}:leggings`,         keys: ['레깅스'] },
      { tag: `${p}:shorts`,           keys: ['반바지', '쇼츠'] },
      { tag: `${p}:training;jogger`,  keys: ['트레이닝', '조거', '운동바지'] },
      { tag: `${p}:slacks`,           keys: ['슬랙스', '정장바지', '치노'] },
      { tag: `${p}:cotton`,           keys: ['면바지', '코튼'] },
    ];
  } else if (level1Tag === 'women:outerwear' || level1Tag === 'men:outerwear') {
    const p = level1Tag;
    rules = [
      { tag: `${p}:long_padding`,   keys: ['롱패딩'] },
      { tag: `${p}:short_padding`,  keys: ['숏패딩', '패딩'] },
      { tag: `${p}:padding_vest`,   keys: ['패딩조끼', '패딩 조끼', '다운 베스트'] },
      { tag: `${p}:hoodie_zip_up`,  keys: ['집업', '후드 집업'] },
      { tag: `${p}:cardigan`,       keys: ['가디건'] },
      { tag: `${p}:coat`,           keys: ['코트'] },
      { tag: `${p}:mustang`,        keys: ['무스탕', '가죽 재킷', '양가죽', '라이더'] },
      { tag: `${p}:fleece`,         keys: ['플리스', '후리스'] },
      { tag: `${p}:jacket`,         keys: ['재킷', '점퍼', '블루종', '바람막이', '윈드'] },
    ];
  } else if (level1Tag === 'women:shoes' || level1Tag === 'men:shoes') {
    const p = level1Tag;
    rules = [
      { tag: `${p}:boots;walker`,     keys: ['부츠', '워커', '앵클부츠'] },
      { tag: `${p}:sandals;slippers`, keys: ['샌들', '슬리퍼', '뮬'] },
      { tag: `${p}:dress_shoes`,      keys: ['구두', '힐', '로퍼', '옥스포드'] },
      { tag: `${p}:sneakers`,         keys: ['스니커즈', '캔버스화'] },
      { tag: `${p}:athletic`,         keys: ['운동화'] },
    ];
  } else if (level1Tag === 'women:bags') {
    rules = [
      { tag: 'women:bags;wallet',         keys: ['지갑'] },
      { tag: 'women:bags:backpack',        keys: ['백팩'] },
      { tag: 'women:bags:tote',            keys: ['토트백'] },
      { tag: 'women:bags:clutch',          keys: ['클러치'] },
      { tag: 'women:bags:shoulder',        keys: ['숄더백'] },
      { tag: 'women:bags:messenger;cross', keys: ['크로스백', '메신저'] },
      { tag: 'women:bags:pouch',           keys: ['파우치'] },
      { tag: 'women:bags:waist',           keys: ['힙색', '웨이스트백'] },
      { tag: 'women:bags:eco',             keys: ['에코백'] },
    ];
  } else if (level1Tag === 'men:bags') {
    rules = [
      { tag: 'men:bags;wallet',           keys: ['지갑'] },
      { tag: 'men:bags:backpack',          keys: ['백팩'] },
      { tag: 'men:bags:tote',              keys: ['토트백'] },
      { tag: 'men:bags:briefcase',         keys: ['브리프케이스', '서류가방'] },
      { tag: 'men:bags:clutch',            keys: ['클러치'] },
      { tag: 'men:bags:shoulder',          keys: ['숄더백'] },
      { tag: 'men:bags:messenger;cross',   keys: ['크로스백', '메신저'] },
      { tag: 'men:bags:pouch',             keys: ['파우치'] },
      { tag: 'men:bags:waist',             keys: ['힙색', '웨이스트백'] },
    ];
  } else if (level1Tag === 'women:accessories' || level1Tag === 'men:accessories') {
    const p = level1Tag;
    rules = [
      { tag: `${p}:hat`,                keys: ['모자', '캡', '버킷햇', '비니', '볼캡'] },
      { tag: `${p}:muffler`,            keys: ['머플러', '스카프', '넥워머'] },
      { tag: `${p}:jewelry`,            keys: ['귀걸이', '목걸이', '반지', '팔찌', '주얼리'] },
      { tag: `${p}:watch`,              keys: ['시계'] },
      { tag: `${p}:belt`,               keys: ['벨트'] },
      { tag: `${p}:sunglasses;eyewear`, keys: ['선글라스', '안경'] },
      { tag: `${p}:socks;legwear`,      keys: ['양말', '스타킹'] },
    ];
  } else if (level1Tag === 'beauty:makeup') {
    rules = [
      { tag: 'beauty:makeup:lip_makeup',    keys: ['립', '립스틱', '틴트', '글로스'] },
      { tag: 'beauty:makeup:eye_makeup',    keys: ['아이섀도', '아이라이너', '마스카라', '아이브로'] },
      { tag: 'beauty:makeup:cheek_contour', keys: ['블러셔', '하이라이터', '쉐이딩', '블러쉬', '컨투어'] },
      { tag: 'beauty:makeup:base_makeup',   keys: ['파운데이션', '쿠션', 'bb크림', 'cc크림', '파우더'] },
    ];
  } else if (level1Tag === 'beauty:skin_care') {
    rules = [
      { tag: 'beauty:skin_care:cleansing',   keys: ['클렌징', '세안', '폼클렌저', '미셀라'] },
      { tag: 'beauty:skin_care:facial_care', keys: ['토너', '에센스', '크림', '세럼', '앰플', '마스크팩'] },
    ];
  } else if (level1Tag === 'beauty:hair_care') {
    rules = [
      { tag: 'beauty:hair_care:scalp_care', keys: ['두피'] },
      { tag: 'beauty:hair_care:styling',    keys: ['왁스', '스타일링', '무스', '스프레이'] },
      { tag: 'beauty:hair_care:basic_care', keys: ['샴푸', '트리트먼트', '컨디셔너'] },
    ];
  } else if (level1Tag === 'women:onepiece') {
    rules = [
      { tag: 'women:onepiece:mini', keys: ['미니'] },
      { tag: 'women:onepiece:long', keys: ['롱', '맥시', '미디'] },
    ];
  }

  for (const r of rules) {
    if (!allowed.has(r.tag)) continue;
    if (r.keys.some((k) => n.includes(k))) return r.tag;
  }
  return null;
}

/**
 * 상품명 + 성별 → Gemini로 level-1(중분류) + level-2(소분류) 카테고리 tag 동시 분류
 * 단일 JSON 응답으로 두 레벨을 한 번에 분류합니다.
 * 실패 시 키워드 휴리스틱 폴백, Redis 캐시 24시간
 */
export async function classifyProductCategory(
  productName: string,
  genderPrefix: GenderPrefix
): Promise<CategoryClassificationResult> {
  const empty: CategoryClassificationResult = { level1: null, level2: null };
  if (!productName?.trim()) return empty;

  // cat2: prefix — 이전 단일 tag 캐시(cat:)와 구분
  const key = cacheKey(`cat2:${genderPrefix}`, productName);
  const cached = await getCache(key);
  if (cached) {
    try {
      return JSON.parse(cached) as CategoryClassificationResult;
    } catch {
      // 파싱 실패 시 무시하고 재분류
    }
  }

  if (!PROJECT_ID && !geminiDeveloperApiKey()) {
    const level1 = inferCategoryHeuristic(productName, genderPrefix);
    const level2 = level1 ? inferSubCategoryHeuristic(productName, level1) : null;
    const result: CategoryClassificationResult = { level1, level2 };
    if (level1) await setCache(key, JSON.stringify(result));
    return result;
  }

  const level1Options = CATEGORY_OPTIONS[genderPrefix];
  const level1List = level1Options
    .map((o, i) => `${i + 1}. "${o.tag}" — ${o.desc}`)
    .join('\n');

  const subBlock = level1Options
    .map((o) => {
      const subs = SUB_CATEGORY_OPTIONS[o.tag];
      if (!subs || subs.length === 0) return null;
      return `[${o.tag}]\n${subs.map((s) => `  "${s.tag}" — ${s.desc}`).join('\n')}`;
    })
    .filter(Boolean)
    .join('\n');

  const prompt =
    `패션/뷰티 상품명을 보고 중분류(level1)와 소분류(level2)를 JSON으로 반환하세요.\n` +
    `소분류를 특정하기 어려우면 "level2": null 로 하세요.\n` +
    `반드시 아래 형식만 출력하세요 (다른 텍스트 금지):\n` +
    `{"level1":"<tag>","level2":"<tag or null>"}\n\n` +
    `상품명: "${productName}"\n\n` +
    `[중분류 목록]\n${level1List}\n\n` +
    `[소분류 목록 (중분류별)]\n${subBlock}`;

  let result: CategoryClassificationResult = { level1: null, level2: null };

  try {
    const res = await generateContentGemini({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 160 },
    });

    if (res.ok) {
      const data = await res.json();
      const raw =
        (data.candidates?.[0]?.content?.parts?.[0]?.text as string | undefined)?.trim() ?? '';

      const jsonMatch = /\{[\s\S]*?\}/.exec(raw);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]) as { level1?: unknown; level2?: unknown };
          const l1 = typeof parsed.level1 === 'string' ? parsed.level1 : null;
          const l2 = typeof parsed.level2 === 'string' ? parsed.level2 : null;
          const validL1Tags = new Set(level1Options.map((o) => o.tag));
          const validL2Tags = new Set(
            l1 ? (SUB_CATEGORY_OPTIONS[l1] ?? []).map((s) => s.tag) : []
          );
          result = {
            level1: l1 && validL1Tags.has(l1) ? l1 : null,
            level2: l2 && validL2Tags.has(l2) ? l2 : null,
          };
        } catch {
          // JSON 파싱 실패 → plain-text 폴백 시도
        }
      }

      if (!result.level1) {
        result.level1 = matchCategoryFromGeminiOutput(raw, level1Options);
      }
    } else {
      console.warn(`[Gemini 카테고리 분류 실패] ${res.status}`);
    }
  } catch (err: unknown) {
    console.warn(
      `[Gemini 카테고리 분류 오류] ${err instanceof Error ? err.message : err}`
    );
  }

  if (!result.level1) {
    result.level1 = inferCategoryHeuristic(productName, genderPrefix);
    if (result.level1) console.warn(`[카테고리] level1 휴리스틱 폴백 → ${result.level1}`);
  }
  if (result.level1 && !result.level2) {
    result.level2 = inferSubCategoryHeuristic(productName, result.level1);
    if (result.level2) console.warn(`[카테고리] level2 휴리스틱 폴백 → ${result.level2}`);
  }

  if (result.level1) {
    await setCache(key, JSON.stringify(result));
  }

  return result;
}

// ─────────────────────────────────────────────────────────────────────────────
// Gemini – 자연스러운 상품명 생성
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 한국어 의류/패션 상품명 → 베트남어 자연스러운 상품명 (Gemini Developer API)
 * 단순 번역이 아니라 현지 패션 마켓에 어울리는 표현을 생성합니다.
 */
export async function translateProductTitle(title: string): Promise<string> {
  if (!title?.trim()) return title;

  const key = cacheKey('vi:title', title);
  const cached = await getCache(key);
  if (cached) return cached;

  if (!PROJECT_ID && !geminiDeveloperApiKey()) {
    throw new Error('GCP_PROJECT_ID 또는 GEMINI_API_KEY(AI Studio)가 필요합니다.');
  }

  const prompt =
    `다음 한국어 의류/패션 상품명을 베트남어로 자연스럽게 번역해주세요.\n` +
    `번역된 상품명만 출력하고, 다른 설명이나 부가 텍스트는 포함하지 마세요.\n\n` +
    `상품명: ${title}`;

  let res: Response;
  try {
    res = await generateContentGemini({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 200,
      },
    });
  } catch (e: unknown) {
    console.warn(
      `[Gemini] 상품명 번역 요청 실패: ${e instanceof Error ? e.message : e}. GCP Translate로 폴백`
    );
    return translateToVietnamese(title);
  }

  if (!res.ok) {
    const err = await res.text();
    console.warn(`[Gemini] 상품명 번역 실패 (${res.status}): ${err}. GCP Translate로 폴백`);
    return translateToVietnamese(title);
  }

  const data = await res.json();
  const translated = (data.candidates?.[0]?.content?.parts?.[0]?.text as string | undefined)?.trim() ?? '';

  if (!translated) {
    return translateToVietnamese(title);
  }

  await setCache(key, translated);
  return translated;
}
