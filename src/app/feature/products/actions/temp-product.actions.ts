'use server';

import { createClient } from '@/utils/supabase/server';
import { db } from '@/lib/db';
import { productTemp } from '@drizzle/schemas';
import { eq, sql } from 'drizzle-orm';
import { ProductFormData } from '@/app/feature/products/types/product.types';
import { isValidSnowflakeId } from '@/app/feature/products/utils/validation.utils';
import { copySellerFilesToTmp, cleanupSellerTmpFolder, cleanupTmpFolderContents } from './storage.actions';

export async function saveTempProduct(productData: ProductFormData, marketId: string, sellerId?: string) {
  try {
    const supabase = await createClient();

    console.log('🔍 [DEBUG] Saving temp product with category:', productData.category);
    console.log('🔍 [DEBUG] Full productData structure:', JSON.stringify(productData, null, 2));

    // 1. {sellerId}-tmp 폴더 cleanup (upsert를 위한 이전 임시저장 삭제)
    if (sellerId) {
      console.log('🔍 [DEBUG] Cleaning up existing sellerId-tmp folder before new temp save');
      const cleanupSuccess = await cleanupSellerTmpFolder(sellerId);
      if (!cleanupSuccess) {
        console.warn('⚠️ sellerId-tmp cleanup failed, but continuing with temp save');
      }
    }

    // 2. 실제 파일들을 {sellerId}/ → {sellerId}-tmp/ 폴더로 복사
    const updatedProductData = { ...productData };

    if (sellerId) {
      console.log('🔄 [DEBUG] Starting file copy from sellerId to sellerId-tmp folder');
      const { success: copySuccess, copiedUrls } = await copySellerFilesToTmp(sellerId);

      if (copySuccess && copiedUrls.length > 0) {
        console.log('✅ File copy successful, updating URLs in product data');

        // 복사된 파일들의 URL 매핑
        const urlMapping = new Map<string, string>();

        // 기존 URL → 새 URL 매핑 생성
        if (productData.mainImageUrl && productData.mainImageUrl.includes(`/${sellerId}/`)) {
          const fileName = productData.mainImageUrl.split('/').pop();
          const newUrl = copiedUrls.find((url) => url.includes(fileName || ''));
          if (newUrl) {
            urlMapping.set(productData.mainImageUrl, newUrl);
            updatedProductData.mainImageUrl = newUrl;
            console.log('🔄 [DEBUG] Updated mainImageUrl with copied file:', newUrl);
          } else {
            console.warn(`⚠️ [DEBUG] Could not find copied URL for main image: ${fileName}`);
          }
        }

        if (productData.detailImageUrls && productData.detailImageUrls.length > 0) {
          updatedProductData.detailImageUrls = productData.detailImageUrls.map((url) => {
            if (url.includes(`/${sellerId}/`)) {
              const fileName = url.split('/').pop();
              const newUrl = copiedUrls.find((copiedUrl) => copiedUrl.includes(fileName || ''));
              if (newUrl) {
                urlMapping.set(url, newUrl);
                console.log('🔄 [DEBUG] Updated detailImageUrl with copied file:', newUrl);
                return newUrl;
              } else {
                console.warn(`⚠️ [DEBUG] Could not find copied URL for detail image: ${fileName}`);
                return url; // 원본 URL 유지
              }
            }
            return url;
          });
        }

        console.log('📋 [DEBUG] URL mapping complete:', Object.fromEntries(urlMapping) as Record<string, string>);
      } else {
        console.warn('⚠️ File copy failed or no files to copy, using fallback method');

        // Fallback: URL 변경 방식 (기존 로직)
        console.log('🔄 [DEBUG] Using fallback URL replacement method');

        if (productData.mainImageUrl && productData.mainImageUrl.includes(`/${sellerId}/`)) {
          const fallbackUrl = productData.mainImageUrl.replace(`/${sellerId}/`, `/${sellerId}-tmp/`);
          updatedProductData.mainImageUrl = fallbackUrl;
          console.log('🔄 [DEBUG] Fallback mainImageUrl:', fallbackUrl);
        }

        if (productData.detailImageUrls && productData.detailImageUrls.length > 0) {
          updatedProductData.detailImageUrls = productData.detailImageUrls.map((url) => {
            if (url.includes(`/${sellerId}/`)) {
              const fallbackUrl = url.replace(`/${sellerId}/`, `/${sellerId}-tmp/`);
              console.log('🔄 [DEBUG] Fallback detailImageUrl:', fallbackUrl);
              return fallbackUrl;
            }
            return url;
          });
        }

        console.log('⚠️ [DEBUG] Using fallback URLs - files may not exist at -tmp paths');
      }
    }

    // 3. 기존 임시저장 데이터 삭제 (DB) - Drizzle
    try {
      await db.delete(productTemp).where(eq(productTemp.marketId, marketId));
    } catch (deleteError) {
      console.error('Delete existing temp product error:', deleteError);
      // 삭제 에러는 무시 (기존 데이터가 없을 수 있음)
    }

    // 4. 새 데이터 삽입 (변경된 이미지 URL로) - Drizzle
    try {
      const tempIdResult = await db.execute(sql`SELECT generate_snowflake(now()) as id`);
      const tempIdRow = tempIdResult[0] as { id: string | bigint } | undefined;
      if (!tempIdRow) throw new Error('Snowflake ID 생성 실패');
      const tempId = String(tempIdRow.id);

      await db.insert(productTemp).values({
        id: tempId,
        marketId: marketId,
        data: updatedProductData as Record<string, unknown>,
      });
    } catch (insertError) {
      console.error('Insert temp product error:', insertError);
      throw insertError;
    }

    console.log('✅ [DEBUG] Successfully saved temp product with -tmp image paths');
    return { success: true };
  } catch (error) {
    console.error('Temp product save error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: errorMessage };
  }
}

export async function loadTempProduct(marketId: string, sellerId?: string) {
  try {
    // Snowflake ID 유효성 검사
    if (!isValidSnowflakeId(marketId)) {
      return { success: false, error: 'Invalid market ID' };
    }

    // Storage API를 위한 supabase 클라이언트 (Drizzle과 별도)
    const supabase = await createClient();

    // 임시저장 데이터 조회 - Drizzle
    const tempData = await db
      .select({ data: productTemp.data })
      .from(productTemp)
      .where(eq(productTemp.marketId, marketId))
      .limit(1);

    if (!tempData || tempData.length === 0) {
      return { success: false, error: 'No temporary data found' };
    }

    const data = tempData[0];

    const loadedData = data.data as unknown as ProductFormData;
    console.log('🔍 [CLIENT DEBUG] Loading temp product with category:', loadedData.category);
    const categoryObj =
      typeof loadedData.category === 'string'
        ? { main: '', middle: '', sub: loadedData.category }
        : loadedData.category;
    console.log('🔍 [CLIENT DEBUG] Category structure:', {
      main: categoryObj?.main || 'EMPTY',
      middle: categoryObj?.middle || 'EMPTY',
      sub: categoryObj?.sub || 'EMPTY',
    });
    console.log('🔍 [CLIENT DEBUG] Full loaded data structure:', JSON.stringify(loadedData, null, 2));

    // sellerId가 있는 경우 이미지 폴더 마이그레이션 수행
    if (sellerId) {
      console.log('🔄 [DEBUG] Starting image migration from sellerId-tmp to sellerId folder');

      // 1. 기존 {sellerId}/ 폴더 cleanup
      const cleanupSuccess = await cleanupTmpFolderContents(sellerId);
      if (!cleanupSuccess) {
        console.warn('⚠️ sellerId folder cleanup failed, but continuing with temp load');
      }

      // 2. {sellerId}-tmp 폴더의 파일들 조회
      const { data: tmpFiles, error: listError } = await supabase.storage.from('products-tmp').list(`${sellerId}-tmp`);

      if (listError) {
        console.error('Failed to list files in sellerId-tmp folder:', listError);
      } else if (tmpFiles && tmpFiles.length > 0) {
        console.log(
          '🔍 [DEBUG] Found files in sellerId-tmp:',
          tmpFiles.map((f: { name: string }) => f.name)
        );

        // 3. 각 파일을 {sellerId}-tmp/ → {sellerId}/ 로 이동
        for (const file of tmpFiles) {
          const fromPath = `${sellerId}-tmp/${file.name}`;
          const toPath = `${sellerId}/${file.name}`;

          try {
            const { error: moveError } = await supabase.storage.from('products-tmp').move(fromPath, toPath);

            if (moveError) {
              console.error(`Failed to move file ${fromPath} → ${toPath}:`, moveError);
            } else {
              console.log(`✅ Successfully moved file: ${fromPath} → ${toPath}`);
            }
          } catch (moveErr) {
            console.error(`Error moving file ${fromPath}:`, moveErr);
          }
        }
      }

      // 4. 이미지 URL들을 {sellerId}-tmp → {sellerId} 로 변경
      const updatedData = { ...loadedData };

      if (loadedData.mainImageUrl && loadedData.mainImageUrl.includes(`/${sellerId}-tmp/`)) {
        updatedData.mainImageUrl = loadedData.mainImageUrl.replace(`/${sellerId}-tmp/`, `/${sellerId}/`);
        console.log('🔄 [DEBUG] Updated mainImageUrl from -tmp to regular folder:', updatedData.mainImageUrl);
      }

      if (loadedData.detailImageUrls && loadedData.detailImageUrls.length > 0) {
        updatedData.detailImageUrls = loadedData.detailImageUrls.map((url) => {
          if (url.includes(`/${sellerId}-tmp/`)) {
            const updatedUrl = url.replace(`/${sellerId}-tmp/`, `/${sellerId}/`);
            console.log('🔄 [DEBUG] Updated detailImageUrl from -tmp to regular folder:', updatedUrl);
            return updatedUrl;
          }
          return url;
        });
      }

      console.log('✅ [DEBUG] Image migration completed successfully');
      return { success: true, data: updatedData };
    }

    return { success: true, data: loadedData };
  } catch (error) {
    console.error('Load temp product error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: errorMessage };
  }
}
