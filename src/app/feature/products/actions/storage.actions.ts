'use server';

import { createClient } from '@/utils/supabase/server';
import { SupabaseClient } from '@supabase/supabase-js';

// products-tmp에서 products 버킷으로 이미지 이동하는 함수 (Supabase move API 사용)
export async function moveImagesToProductsBucket(
  tmpUrls: string[],
  productId: string,
  sellerId: string,
  marketId: string
): Promise<string[]> {
  try {
    const supabase = await createClient();
    const newUrls: string[] = [];

    // 1. products 버킷에 market_id/product_id 폴더 구조 생성 (RLS 정책 준수)
    const folderMarker = `${marketId}/${productId}/.folder_marker`;
    const { error: folderError } = await supabase.storage
      .from('products')
      .upload(folderMarker, new Blob([''], { type: 'text/plain' }), {
        cacheControl: '3600',
        upsert: true,
      });

    if (folderError) {
      console.warn('Folder marker creation failed:', folderError);
    } else {
    }

    // 2. 각 이미지를 products-tmp에서 products로 이동
    for (const tmpUrl of tmpUrls) {
      try {
        // URL에서 파일 경로 추출 (Signed URL의 쿼리 파라미터 제거)
        const urlParts = tmpUrl.split('/');
        const fileName = urlParts[urlParts.length - 1].split('?')[0];
        const tmpPath = `${sellerId}/${fileName}`;
        const newPath = `${marketId}/${productId}/${fileName}`; // RLS 정책 준수: market_id/product_id/file

        // Supabase move API 사용하여 products-tmp에서 products로 이동
        const { error: moveError } = await supabase.storage.from('products-tmp').move(tmpPath, newPath, {
          destinationBucket: 'products',
        });

        if (moveError) {
          console.error('Move error:', moveError);
          throw moveError;
        }

        // 3. 이동 확인 - products 버킷에서 파일 존재 여부 체크
        const { data: fileExists, error: checkError } = await supabase.storage
          .from('products')
          .list(`${marketId}/${productId}`, {
            search: fileName,
          });

        if (checkError || !fileExists || fileExists.length === 0) {
          throw new Error(`File verification failed for ${fileName}`);
        }

        // 새 URL 생성 (market_id/product_id/file 경로)
        const {
          data: { publicUrl },
        } = supabase.storage.from('products').getPublicUrl(newPath);

        newUrls.push(publicUrl);
      } catch (error) {
        console.error(`❌ Failed to move file: ${tmpUrl}`, error);
        // 실패한 파일은 원본 URL 유지
        newUrls.push(tmpUrl);
      }
    }

    // 4. 모든 이미지 이동이 성공한 경우에만 해당 이미지들만 삭제 (다른 임시저장은 유지)
    if (newUrls.length === tmpUrls.length && !newUrls.some((url) => url.includes('products-tmp'))) {
      const cleanupSuccess = await cleanupSpecificTmpImages(sellerId, tmpUrls);
      if (cleanupSuccess) {
        console.log('✅ Successfully cleaned up specific tmp images for this product');
      } else {
        console.warn('⚠️ Specific tmp image cleanup failed, but image migration succeeded');
      }
    }

    // 폴더 마커 파일 삭제
    const { error: removeMarkerError } = await supabase.storage.from('products').remove([folderMarker]);

    if (removeMarkerError) {
      console.warn('Folder marker removal failed:', removeMarkerError);
    }

    return newUrls;
  } catch (error) {
    console.error('🚨 Bucket migration failed:', error);
    return tmpUrls; // 실패시 원본 URL들 반환
  }
}

// Supabase Storage에서 파일을 복사하는 함수
async function copyFileInStorage(
  supabase: SupabaseClient,
  fromPath: string,
  toPath: string,
  bucketName: string = 'products-tmp'
): Promise<boolean> {
  try {
    console.log(`📋 [DEBUG] Starting file copy: ${fromPath} → ${toPath}`);
    console.log(`📋 [DEBUG] Bucket: ${bucketName}`);

    // 원본 파일 다운로드
    console.log(`⬇️ [DEBUG] Downloading file: ${fromPath}`);
    const { data: fileData, error: downloadError } = await supabase.storage.from(bucketName).download(fromPath);

    console.log(`⬇️ [DEBUG] Download result:`, {
      success: !downloadError,
      fileSize: fileData ? fileData.size : 'N/A',
      fileType: fileData ? fileData.type : 'N/A',
      error: downloadError,
    });

    if (downloadError) {
      console.error(`🚨 Failed to download file ${fromPath}:`, downloadError);
      console.error(`🚨 Download error details:`, {
        message: downloadError.message,
        cause: downloadError.cause,
      });
      return false;
    }

    if (!fileData) {
      console.error(`🚨 Downloaded file data is null for ${fromPath}`);
      return false;
    }

    // 목적지에 파일 업로드
    console.log(`⬆️ [DEBUG] Uploading file: ${toPath}`);
    console.log(`⬆️ [DEBUG] File size: ${fileData.size} bytes, type: ${fileData.type}`);
    const { data: uploadData, error: uploadError } = await supabase.storage.from(bucketName).upload(toPath, fileData, {
      cacheControl: '3600',
      upsert: true,
    });

    console.log(`⬆️ [DEBUG] Upload result:`, {
      success: !uploadError,
      uploadData,
      error: uploadError,
    });

    if (uploadError) {
      console.error(`🚨 Failed to upload file to ${toPath}:`, uploadError);
      console.error(`🚨 Upload error details:`, {
        message: uploadError.message,
        cause: uploadError.cause,
      });
      return false;
    }

    console.log(`✅ Successfully copied: ${fromPath} → ${toPath}`);
    return true;
  } catch (error) {
    console.error(`🚨 Copy file error: ${fromPath} → ${toPath}:`, error);
    console.error(`🚨 Exception details:`, {
      name: error instanceof Error ? error.name : 'Unknown',
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : 'No stack trace',
    });
    return false;
  }
}

// sellerId 폴더의 모든 파일을 sellerId-tmp 폴더로 복사하는 함수
export async function copySellerFilesToTmp(sellerId: string): Promise<{ success: boolean; copiedUrls: string[] }> {
  try {
    console.log(`🔍 [DEBUG] Starting copy operation from ${sellerId}/ to ${sellerId}-tmp/`);
    console.log(`🔍 [DEBUG] Seller ID: "${sellerId}"`);

    const supabase = await createClient();
    const copiedUrls: string[] = [];

    // 먼저 버킷 존재 확인
    const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets();
    console.log(
      '🪣 [DEBUG] Available buckets:',
      buckets?.map((b) => b.name)
    );
    if (bucketsError) {
      console.error('🚨 Failed to list buckets:', bucketsError);
    }

    // sellerId 폴더의 모든 파일 목록 가져오기
    console.log(`🔍 [DEBUG] Listing files in folder: "${sellerId}"`);
    const { data: files, error: listError } = await supabase.storage.from('products-tmp').list(sellerId);

    console.log(`📂 [DEBUG] List operation result:`, { files, listError });

    if (listError) {
      console.error(`🚨 Failed to list files in ${sellerId}/ folder:`, listError);
      console.error(`🚨 List error details:`, {
        message: listError.message,
        cause: listError.cause,
      });
      return { success: false, copiedUrls: [] };
    }

    if (!files || files.length === 0) {
      console.log(`⚠️ No files found in ${sellerId}/ folder`);
      console.log(`📊 [DEBUG] Files array:`, files);

      // 빈 폴더 확인을 위해 다른 방법으로도 시도
      try {
        const { data: rootFiles } = await supabase.storage.from('products-tmp').list('', { limit: 100 });
        console.log(
          `📂 [DEBUG] Root level folders/files:`,
          rootFiles?.map((f) => f.name)
        );
      } catch (rootCheckError) {
        console.log(`🔍 [DEBUG] Root check failed:`, rootCheckError);
      }

      return { success: true, copiedUrls: [] };
    }

    console.log(
      `📋 [DEBUG] Found ${files.length} files to copy:`,
      files.map((f) => f.name)
    );

    // 각 파일을 {sellerId}-tmp/ 폴더로 복사
    const copyPromises = files.map(async (file, index) => {
      const fromPath = `${sellerId}/${file.name}`;
      const toPath = `${sellerId}-tmp/${file.name}`;

      console.log(`📋 [DEBUG] Copy ${index + 1}/${files.length}: ${fromPath} → ${toPath}`);

      const copySuccess = await copyFileInStorage(supabase, fromPath, toPath);
      if (copySuccess) {
        // 새로운 URL 생성
        const { data: urlData, error: urlError } = await supabase.storage
          .from('products-tmp')
          .createSignedUrl(toPath, 86400);
        if (urlError) {
          throw new Error(`Create signed url failed: ${urlError.message}`);
        }
        const url = urlData.signedUrl;
        copiedUrls.push(url);
        console.log(`✅ [DEBUG] File ${index + 1} copied successfully: ${url}`);
      } else {
        console.error(`❌ [DEBUG] File ${index + 1} copy failed: ${fromPath}`);
      }
      return copySuccess;
    });

    const results = await Promise.all(copyPromises);
    const successCount = results.filter(Boolean).length;

    console.log(`📋 [DEBUG] Copy operation completed:`);
    console.log(`✅ Success: ${successCount}/${files.length} files`);
    console.log(`❌ Failed: ${files.length - successCount}/${files.length} files`);
    console.log(`🔗 Copied URLs:`, copiedUrls);

    return {
      success: successCount === files.length,
      copiedUrls,
    };
  } catch (error) {
    console.error('🚨 Copy seller files to tmp failed:', error);
    console.error('🚨 Error details:', {
      name: error instanceof Error ? error.name : 'Unknown',
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : 'No stack trace',
    });
    return { success: false, copiedUrls: [] };
  }
}

// products-tmp 폴더 내용만 삭제하는 함수 (폴더는 유지) - ⚠️ 전체 sellerId 폴더 삭제
export async function cleanupTmpFolderContents(sellerId: string): Promise<boolean> {
  try {
    console.log('⚠️ [WARNING] cleanupTmpFolderContents will delete ALL tmp files for sellerId:', sellerId);
    console.log('⚠️ [WARNING] This may affect multiple markets. Consider using cleanupSpecificTmpImages instead.');

    const supabase = await createClient();

    // sellerId 폴더의 모든 파일 목록 가져오기
    const { data: files, error: listError } = await supabase.storage.from('products-tmp').list(sellerId);

    if (listError) {
      console.error('Failed to list tmp files:', listError);
      return false;
    }

    if (!files || files.length === 0) {
      console.log('✅ No tmp files to cleanup for sellerId:', sellerId);
      return true;
    }

    // 파일들만 삭제 (폴더는 유지)
    const filePaths = files.map((file) => `${sellerId}/${file.name}`);
    console.log('🗑️ [DEBUG] Deleting tmp files:', filePaths);

    const { error: deleteError } = await supabase.storage.from('products-tmp').remove(filePaths);

    if (deleteError) {
      console.error('Failed to delete tmp files:', deleteError);
      return false;
    }

    console.log(`✅ Successfully cleaned up ${filePaths.length} tmp files for sellerId: ${sellerId}`);
    return true;
  } catch (error) {
    console.error('🚨 Cleanup failed:', error);
    return false;
  }
}

// Backward compatibility alias for cleanupTmpFolderContents
export async function cleanupTmpFolder(sellerId: string): Promise<boolean> {
  console.log(
    '⚠️ [DEPRECATED] cleanupTmpFolder called - consider using cleanupTmpFolderContents or cleanupSpecificTmpImages'
  );
  return cleanupTmpFolderContents(sellerId);
}

// 특정 이미지들만 삭제하는 함수 (다른 임시저장 이미지는 유지)
export async function cleanupSpecificTmpImages(sellerId: string, imageUrls: string[]): Promise<boolean> {
  try {
    if (!imageUrls || imageUrls.length === 0) {
      console.log('🔍 [DEBUG] No specific images to cleanup');
      return true;
    }

    const supabase = await createClient();

    // imageUrls에서 파일명만 추출 (Signed URL의 쿼리 파라미터 제거)
    const fileNames: string[] = [];
    imageUrls.forEach((url) => {
      if (url.includes('products-tmp')) {
        const urlParts = url.split('/');
        const fileName = urlParts[urlParts.length - 1].split('?')[0];
        if (fileName) {
          fileNames.push(`${sellerId}/${fileName}`);
        }
      }
    });

    console.log('🗂️ [DEBUG] Files to delete from products-tmp:', fileNames);

    if (fileNames.length === 0) {
      console.log('🔍 [DEBUG] No tmp files to cleanup');
      return true;
    }

    // 특정 파일들만 삭제
    const { error } = await supabase.storage.from('products-tmp').remove(fileNames);

    if (error) {
      console.error('🚨 Failed to cleanup specific tmp files:', error);
      return false;
    }

    console.log(`✅ Successfully cleaned up ${fileNames.length} specific tmp files`);
    return true;
  } catch (error) {
    console.error('🚨 Specific cleanup failed:', error);
    return false;
  }
}

// {sellerId}-tmp 폴더 전용 cleanup 함수 (임시저장 upsert용)
export async function cleanupSellerTmpFolder(sellerId: string): Promise<boolean> {
  try {
    console.log('🔍 [DEBUG] Cleaning up sellerId-tmp folder:', `${sellerId}-tmp`);

    const supabase = await createClient();

    // {sellerId}-tmp 폴더의 모든 파일 목록 가져오기
    const { data: files, error: listError } = await supabase.storage.from('products-tmp').list(`${sellerId}-tmp`);

    if (listError) {
      console.error('Failed to list tmp files in sellerId-tmp folder:', listError);
      return false;
    }

    if (!files || files.length === 0) {
      console.log('✅ No files to cleanup in sellerId-tmp folder');
      return true;
    }

    // 파일들만 삭제 (폴더는 유지)
    const filePaths = files.map((file) => `${sellerId}-tmp/${file.name}`);
    console.log('🗑️ [DEBUG] Deleting files from sellerId-tmp:', filePaths);

    const { error: deleteError } = await supabase.storage.from('products-tmp').remove(filePaths);

    if (deleteError) {
      console.error('Failed to delete files from sellerId-tmp folder:', deleteError);
      return false;
    }

    console.log(`✅ Successfully cleaned up ${filePaths.length} files from ${sellerId}-tmp folder`);
    return true;
  } catch (error) {
    console.error('🚨 sellerId-tmp cleanup failed:', error);
    return false;
  }
}
