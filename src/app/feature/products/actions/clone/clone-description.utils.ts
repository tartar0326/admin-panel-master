import { db } from '@/lib/db';
import { productDescriptions } from '@drizzle/schemas';
import { eq, sql } from 'drizzle-orm';
import { translateHTMLToVietnamese, translateToVietnamese } from '@/utils/translator';
import { DrizzleTransaction } from './types';

/**
 * product_descriptions 복제 (트랜잭션 지원)
 */
export async function cloneProductDescriptionWithTx(
  tx: DrizzleTransaction,
  krProductId: string,
  vnProductId: string
): Promise<void> {
  console.log(`📝 [VN Clone TX Description] 시작`);

  const krDescriptions = await tx
    .select()
    .from(productDescriptions)
    .where(eq(productDescriptions.productId, krProductId))
    .limit(1);

  if (!krDescriptions || krDescriptions.length === 0) {
    console.log(`ℹ️ [VN Clone TX Description] KR description 없음, 스킵`);
    return;
  }

  const krDescription = krDescriptions[0];

  // description_data 추출
  let krDescriptionContent = '';
  const krDescData = krDescription.descriptionData;
  if (typeof krDescData === 'string') {
    krDescriptionContent = krDescData;
  } else if (krDescData && typeof krDescData === 'object' && 'content' in krDescData) {
    krDescriptionContent = ((krDescData as Record<string, unknown>).content as string) || '';
  }

  // 병렬 번역
  const [vnDescriptionContent, vnMatter, vnManufacturingCompany, vnWarrantyOptions] = await Promise.all([
    translateHTMLToVietnamese(krDescriptionContent),
    translateToVietnamese(krDescription.matter || ''),
    translateToVietnamese(krDescription.manufacturingCompany || ''),
    translateToVietnamese(krDescription.warrantyOptions || ''),
  ]);

  // description_data 형태 유지
  let vnDescriptionData: Record<string, unknown>;
  if (typeof krDescData === 'object' && krDescData !== null && 'content' in krDescData) {
    vnDescriptionData = {
      ...(krDescData as Record<string, unknown>),
      content: vnDescriptionContent,
    };
  } else {
    vnDescriptionData = { content: vnDescriptionContent };
  }

  const descIdResult = await tx.execute(sql`SELECT generate_snowflake(now()) as id`);
  const descIdRow = descIdResult[0] as { id: string | bigint } | undefined;
  if (!descIdRow) throw new Error('Description Snowflake ID 생성 실패');
  const descId = String(descIdRow.id);

  await tx.insert(productDescriptions).values({
    id: descId,
    productId: vnProductId,
    language: 'vi',
    descriptionData: vnDescriptionData,
    matter: vnMatter,
    manufacturingCompany: vnManufacturingCompany,
    manufacturingCountry: krDescription.manufacturingCountry || 'KR',
    warrantyOptions: vnWarrantyOptions,
    meta: krDescription.meta as Record<string, unknown>,
  });

  console.log(`✅ [VN Clone TX Description] Description 복제 완료`);
}

/**
 * product_descriptions 복제
 */
export async function cloneProductDescription(krProductId: string, vnProductId: string): Promise<void> {
  try {
    console.log(`📝 [VN Clone Description] 시작 - KR: ${krProductId}, VN: ${vnProductId}`);
    // KR description 조회 (Drizzle)
    console.log(`🔍 [VN Clone Description] KR description 조회 중... (Drizzle)`);
    const krDescriptions = await db
      .select()
      .from(productDescriptions)
      .where(eq(productDescriptions.productId, krProductId))
      .limit(1);

    console.log(`📦 [VN Clone Description] KR description:`, krDescriptions);

    if (!krDescriptions || krDescriptions.length === 0) {
      console.log('ℹ️ [VN Clone Description] KR description 없음, 스킵');
      return;
    }

    const krDescription = krDescriptions[0];

    // VN description 생성
    // ✅ 자동 번역 적용: HTML 내용을 한국어 → 베트남어로 자동 번역
    console.log(`🌐 [VN Clone Translation] 상품 설명 번역 시작...`);

    // description_data가 객체일 경우 content 필드 추출
    let krDescriptionContent = '';
    const krDescData = krDescription.descriptionData;
    if (typeof krDescData === 'string') {
      krDescriptionContent = krDescData;
    } else if (krDescData && typeof krDescData === 'object' && 'content' in (krDescData as Record<string, unknown>)) {
      krDescriptionContent = ((krDescData as Record<string, unknown>).content as string) || '';
    }

    const krMatter = (krDescription.matter as string) || '';
    const krManufacturingCompany = (krDescription.manufacturingCompany as string) || '';
    const krWarrantyOptions = (krDescription.warrantyOptions as string) || '';

    // 병렬 번역으로 속도 향상
    const [vnDescriptionContent, vnMatter, vnManufacturingCompany, vnWarrantyOptions] = await Promise.all([
      translateHTMLToVietnamese(krDescriptionContent),
      translateToVietnamese(krMatter),
      translateToVietnamese(krManufacturingCompany),
      translateToVietnamese(krWarrantyOptions),
    ]);

    console.log(`✅ [VN Clone Translation] 상품 설명 번역 완료`);

    // description_data를 동일한 형태로 유지 (객체 또는 문자열)
    let vnDescriptionData: unknown;
    if (typeof krDescData === 'object' && krDescData !== null && 'content' in krDescData) {
      // 객체 형태인 경우 content만 번역하고 rendered_content는 그대로 유지
      vnDescriptionData = {
        ...krDescData,
        content: vnDescriptionContent,
      };
    } else {
      // 문자열인 경우 번역된 문자열 사용
      vnDescriptionData = vnDescriptionContent;
    }

    const vnDescriptionInsertData = {
      productId: vnProductId,
      language: 'vi' as const, // 베트남어로 설정
      descriptionData: vnDescriptionData as Record<string, unknown>, // 자동 번역된 베트남어 HTML (객체 또는 문자열)
      matter: vnMatter, // 자동 번역된 소재
      manufacturingCompany: vnManufacturingCompany, // 자동 번역된 제조사
      manufacturingCountry: (krDescription.manufacturingCountry as string) || 'KR',
      warrantyOptions: vnWarrantyOptions, // 자동 번역된 보증 옵션
      meta: (krDescription.meta as Record<string, unknown>) || {},
    };

    console.log(`💾 [VN Clone Description] VN description 삽입 시도:`, vnDescriptionInsertData);

    // Drizzle로 삽입 (with Snowflake ID)
    try {
      const descIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
      const descIdRow = descIdResult[0] as { id: string | bigint } | undefined;
      if (!descIdRow) throw new Error('Description Snowflake ID 생성 실패');
      const descId = String(descIdRow.id);

      await db.insert(productDescriptions).values({
        id: descId,
        productId: vnDescriptionInsertData.productId,
        language: vnDescriptionInsertData.language as 'vi' | 'ko' | 'en' | 'ja' | 'zh',
        descriptionData: vnDescriptionInsertData.descriptionData,
        matter: vnDescriptionInsertData.matter || '',
        manufacturingCompany: vnDescriptionInsertData.manufacturingCompany || '',
        manufacturingCountry: vnDescriptionInsertData.manufacturingCountry || '',
        warrantyOptions: vnDescriptionInsertData.warrantyOptions || '',
        meta: vnDescriptionInsertData.meta,
      });
    } catch (insertError) {
      console.error(`❌ [VN Clone Description] 삽입 에러:`, insertError);
      throw insertError;
    }

    console.log(`✅ [VN Clone Description] Description 복제 완료`);
  } catch (error) {
    console.error('❌ [VN Clone Description] 전체 실패:', error);
    throw error; // 에러를 상위로 전파
  }
}

/**
 * VN → KR product_descriptions 복제
 */
export async function cloneVNtoKRDescription(vnProductId: string, krProductId: string): Promise<void> {
  try {
    // Drizzle로 VN descriptions 조회
    const vnDescriptions = await db
      .select()
      .from(productDescriptions)
      .where(eq(productDescriptions.productId, vnProductId));

    if (!vnDescriptions || vnDescriptions.length === 0) {
      console.warn(`⚠️ [KR Clone] VN descriptions 없음`);
      return;
    }

    // VN description 찾기
    const vnDescription = vnDescriptions.find((d) => d.language === 'vi') || vnDescriptions[0];

    if (vnDescription) {
      // Drizzle로 KR description 삽입 (with Snowflake ID)
      try {
        const descIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
        const descIdRow = descIdResult[0] as { id: string | bigint } | undefined;
        if (!descIdRow) throw new Error('Description Snowflake ID 생성 실패');
        const descId = String(descIdRow.id);

        await db.insert(productDescriptions).values({
          id: descId,
          productId: krProductId,
          language: 'ko' as const,
          descriptionData: vnDescription.descriptionData as Record<string, unknown>,
          manufacturingCompany: vnDescription.manufacturingCompany || '',
          manufacturingCountry: vnDescription.manufacturingCountry || '',
          matter: vnDescription.matter || '',
          warrantyOptions: vnDescription.warrantyOptions || '',
          meta: vnDescription.meta as Record<string, unknown>,
        });
      } catch (insertError) {
        console.error(`❌ [KR Clone] Description 삽입 실패:`, insertError);
        return;
      }
    }

    console.log(`✅ [KR Clone] Description 복제 완료`);
  } catch (error) {
    console.error('❌ [KR Clone] Description 복제 실패:', error);
  }
}
