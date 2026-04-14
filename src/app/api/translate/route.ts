import { NextResponse } from 'next/server';
import { translateToVietnamese, translateHTMLToVietnamese } from '@/utils/translator';

export const dynamic = 'force-dynamic';

/**
 * POST /api/translate
 * Body: { text: string; from?: string; to?: string }
 * Response: { success: true; translatedText: string }
 *
 * useTranslate 훅에서 클라이언트 측 번역 요청에 사용됩니다.
 * 현재 ko → vi 번역만 지원합니다.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { text, from = 'ko', to = 'vi' } = body as {
      text?: string;
      from?: string;
      to?: string;
    };

    if (!text || typeof text !== 'string' || !text.trim()) {
      return NextResponse.json({ error: '번역할 텍스트가 없습니다.' }, { status: 400 });
    }

    if (from !== 'ko' || to !== 'vi') {
      return NextResponse.json(
        { error: `현재 ko→vi 번역만 지원합니다. (요청: ${from}→${to})` },
        { status: 400 }
      );
    }

    // HTML 태그 포함 여부로 번역 방식 결정
    const isHtml = /<[a-zA-Z][^>]*>/.test(text);
    const translatedText = isHtml
      ? await translateHTMLToVietnamese(text)
      : await translateToVietnamese(text);

    return NextResponse.json({ success: true, translatedText });
  } catch (error) {
    console.error('[번역 API 오류]', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '번역 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
