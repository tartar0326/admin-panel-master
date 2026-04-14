import { ProductFormData } from '@/app/feature/products/types/product.types';
import { createClient } from '@/utils/supabase/server';
import { sanitizeHTML } from '@/utils/sanitize-html';

export async function migrateImagesDuringCreation(
  productData: ProductFormData,
  sellerId: string,
  finalMarketId: string,
  preGeneratedProductId: string
) {
  console.log('📦 서버: 이미지 마이그레이션 시작 (병렬 처리)...');
  const { copyImageToProduct, validateTmpFiles, migrateEditorImages } = await import(
    '@/utils/editor-image-migration'
  );

  // 마이그레이션 전 tmp 파일 검증
  const imageUrlsToValidate: string[] = [];
  if (productData.mainImageUrl && productData.mainImageUrl.includes('products-tmp')) {
    imageUrlsToValidate.push(productData.mainImageUrl);
  }
  if (productData.detailImageUrls && productData.detailImageUrls.length > 0) {
    imageUrlsToValidate.push(...productData.detailImageUrls.filter((url) => url.includes('products-tmp')));
  }
  if (productData.renderedDescriptionUrl && productData.renderedDescriptionUrl.includes('products-tmp')) {
    imageUrlsToValidate.push(productData.renderedDescriptionUrl);
  }

  if (imageUrlsToValidate.length > 0) {
    console.log(`🔍 마이그레이션 전 ${imageUrlsToValidate.length}개 tmp 파일 검증 중...`);
    const validation = await validateTmpFiles(imageUrlsToValidate, true);
    if (!validation.valid) {
      console.error('❌ tmp 파일 검증 실패:', validation.invalidUrls);
      throw new Error(
        `이미지 파일을 찾을 수 없습니다. 다음 파일들을 확인해주세요: ${validation.invalidUrls.length}개 파일`
      );
    }
    console.log('✅ 모든 tmp 파일 검증 완료');
  }

  // ✅ 병렬 처리: 에디터 이미지, 대표 이미지, 렌더링 이미지 마이그레이션
  const migrationPromises: Array<Promise<unknown>> = [];

  // 헬퍼 함수: 단일 이미지 마이그레이션
  const migrateSingleImage = async (
    imageUrl: string,
    imageType: 'main' | 'rendered'
  ): Promise<string> => {
    const filePath = imageUrl.split('/products-tmp/')[1];
    if (!filePath) {
      throw new Error(`${imageType === 'main' ? '대표' : '렌더링된'} 이미지의 파일 경로를 추출할 수 없습니다.`);
    }

    const newUrl = await copyImageToProduct(filePath, sellerId, true, finalMarketId, preGeneratedProductId);
    if (!newUrl) {
      throw new Error(`${imageType === 'main' ? '대표' : '렌더링된 설명'} 이미지 마이그레이션에 실패했습니다.`);
    }
    return newUrl;
  };

  // 1. 에디터 이미지 마이그레이션
  const sanitizedDescription = productData.description ? sanitizeHTML(productData.description) : '';
  if (sanitizedDescription && sellerId) {
    migrationPromises.push(
      (async () => {
        const migrationResult = await migrateEditorImages(
          sanitizedDescription,
          sellerId,
          true,
          finalMarketId,
          preGeneratedProductId
        );

        // 마이그레이션 결과 검증
        const remainingTmpUrls = migrationResult.newContent.match(/products-tmp|product-tmp/g);
        if (remainingTmpUrls) {
          throw new Error(
            `에디터 이미지 마이그레이션에 실패했습니다. ${remainingTmpUrls.length}개 이미지를 처리할 수 없습니다.`
          );
        }

        const tmpUrlsInOriginal = (productData.description.match(/products-tmp|product-tmp/g) || []).length;
        if (tmpUrlsInOriginal > 0 && migrationResult.migratedUrls.length < tmpUrlsInOriginal) {
          throw new Error(`에디터 이미지 마이그레이션에 실패했습니다. 일부 이미지를 처리할 수 없습니다.`);
        }

        productData.description = migrationResult.newContent;
        console.log(`✅ 서버: 에디터 이미지 마이그레이션 완료: ${migrationResult.migratedUrls.length}개 이미지 이동`);
        return migrationResult;
      })()
    );
  }

  // 2. 대표 이미지 마이그레이션
  if (productData.mainImageUrl && productData.mainImageUrl.includes('products-tmp')) {
    const mainImageUrl = productData.mainImageUrl;
    migrationPromises.push(
      (async () => {
        const newUrl = await migrateSingleImage(mainImageUrl, 'main');
        productData.mainImageUrl = newUrl;
        console.log(`✅ 서버: 대표 이미지 마이그레이션 완료: ${newUrl}`);
        return newUrl;
      })()
    );
  }

  // 3. 렌더링된 설명 이미지 마이그레이션
  if (productData.renderedDescriptionUrl && productData.renderedDescriptionUrl.includes('products-tmp')) {
    const renderedUrl = productData.renderedDescriptionUrl;
    migrationPromises.push(
      (async () => {
        const newUrl = await migrateSingleImage(renderedUrl, 'rendered');
        productData.renderedDescriptionUrl = newUrl;
        console.log(`✅ 서버: 렌더링된 설명 이미지 마이그레이션 완료: ${newUrl}`);
        return newUrl;
      })()
    );
  }

  // ✅ 모든 이미지 마이그레이션 병렬 실행
  if (migrationPromises.length > 0) {
    await Promise.all(migrationPromises);
    console.log(`✅ 서버: 모든 이미지 마이그레이션 완료 (${migrationPromises.length}개 작업 병렬 처리)`);
  }

  // 커버 이미지 마이그레이션 (병렬 처리)
  if (productData.detailImageUrls && productData.detailImageUrls.length > 0) {
    const tmpImageTasks: Array<{ url: string; filePath: string }> = [];
    const nonTmpUrls: string[] = [];

    // tmp 이미지와 아닌 이미지 분리
    for (const url of productData.detailImageUrls) {
      if (url.includes('products-tmp')) {
        const filePath = url.split('/products-tmp/')[1];
        if (filePath) {
          tmpImageTasks.push({ url, filePath });
        } else {
          throw new Error(`커버 이미지의 파일 경로를 추출할 수 없습니다: ${url}`);
        }
      } else {
        nonTmpUrls.push(url);
      }
    }

    // 병렬로 마이그레이션 처리
    let migratedDetailUrls: string[] = [];
    if (tmpImageTasks.length > 0) {
      console.log(`📦 서버: ${tmpImageTasks.length}개 커버 이미지 병렬 마이그레이션 시작...`);

      const migrationPromises = tmpImageTasks.map(async ({ url, filePath }) => {
        const newUrl = await copyImageToProduct(filePath, sellerId, true, finalMarketId, preGeneratedProductId);
        if (!newUrl) {
          throw new Error(`커버 이미지 마이그레이션 실패: ${url}`);
        }
        return { originalUrl: url, newUrl };
      });

      const migrationResults = await Promise.all(migrationPromises);

      // 성공한 이미지들을 추적 및 URL 업데이트
      migratedDetailUrls = [...nonTmpUrls];
      for (const result of migrationResults) {
        migratedDetailUrls.push(result.newUrl);
        console.log(`✅ 서버: 커버 이미지 마이그레이션 완료: ${result.newUrl}`);
      }

      productData.detailImageUrls = migratedDetailUrls;
    } else {
      migratedDetailUrls = nonTmpUrls;
      productData.detailImageUrls = nonTmpUrls;
    }

    // detailImagesMetadata의 URL도 함께 업데이트
    if (productData.detailImagesMetadata && productData.detailImagesMetadata.length > 0) {
      productData.detailImagesMetadata = productData.detailImagesMetadata.map((meta, index) => {
        const migratedUrl = migratedDetailUrls[index];
        if (migratedUrl) {
          return {
            ...meta,
            url: migratedUrl, // 마이그레이션된 URL로 업데이트
          };
        }
        return meta;
      });
      console.log(`✅ 서버: detailImagesMetadata URL 업데이트 완료`);
    }

    console.log(`✅ 서버: 모든 커버 이미지 마이그레이션 완료`);
  }

  // 렌더링된 이미지가 이미 products 버킷에 있는지 확인
  if (productData.renderedDescriptionUrl && !productData.renderedDescriptionUrl.includes('products-tmp')) {
    if (productData.renderedDescriptionUrl.includes('/products/')) {
      console.log('✅ 렌더링된 이미지가 이미 products 버킷에 있음 (마이그레이션 불필요)');
    } else {
      console.warn('⚠️ 렌더링된 이미지 URL이 예상과 다릅니다:', productData.renderedDescriptionUrl);
    }
  } else if (!productData.renderedDescriptionUrl) {
    console.log('ℹ️ 렌더링된 설명 이미지 없음 - HTML만 저장됨');
  }
}

/**
 * 상품 이미지 롤백 (Storage 폴더 전체 삭제)
 * 트랜잭션 실패 시 마이그레이션된 이미지들을 삭제
 */
export async function rollbackProductImages(productId: string, sellerId: string, marketId: string): Promise<void> {
  try {
    const supabase = await createClient();

    // products 버킷에서 해당 productId 폴더의 파일들 조회
    const folderPath = `${sellerId}/${marketId}/${productId}`;
    console.log(`🔍 [rollbackProductImages] 폴더 조회: products/${folderPath}`);

    const { data: files, error: listError } = await supabase.storage.from('products').list(folderPath);

    if (listError) {
      console.error(`⚠️ [rollbackProductImages] 폴더 조회 실패:`, listError);
      return;
    }

    if (!files || files.length === 0) {
      console.log(`ℹ️ [rollbackProductImages] 삭제할 이미지 없음`);
      return;
    }

    // 파일들 삭제
    const filePaths = files.map((file) => `${folderPath}/${file.name}`);
    console.log(`🗑️ [rollbackProductImages] ${filePaths.length}개 파일 삭제 시도...`);

    const { error: deleteError } = await supabase.storage.from('products').remove(filePaths);

    if (deleteError) {
      console.error(`⚠️ [rollbackProductImages] 이미지 삭제 실패:`, deleteError);
    } else {
      console.log(`✅ [rollbackProductImages] 이미지 롤백 완료 (${filePaths.length}개 삭제)`);
    }
  } catch (error) {
    console.error('❌ [rollbackProductImages] 이미지 롤백 전체 실패:', error);
    // 이미지 롤백 실패해도 에러를 throw하지 않음 (DB 롤백은 이미 완료됨)
  }
}
