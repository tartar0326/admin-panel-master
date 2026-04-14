import { useState, useCallback, useRef, useEffect } from 'react';
import { UseFormGetValues, UseFormSetValue } from 'react-hook-form';
import { LocalProductFormData } from '@/app/feature/products/components/edit/types';
import {
  uploadProductImageToTmp,
  uploadMultipleProductImages,
  deleteImageFromTmpStorage,
} from '@/utils/supabase/client-image-upload';

interface UseProductEditImagesProps {
  getValues: UseFormGetValues<LocalProductFormData>;
  setValue: UseFormSetValue<LocalProductFormData>;
  getSellerId: () => Promise<string | null>;
  t: (key: string, options?: any) => string;
}

export function useProductEditImages({ getValues, setValue, getSellerId, t }: UseProductEditImagesProps) {
  const [mainImageUploading, setMainImageUploading] = useState(false);
  const [coverImagesUploading, setCoverImagesUploading] = useState(false);
  const [isEditorUploading, setIsEditorUploading] = useState(false); // 에디터 이미지 업로드 상태

  // ✅ 이미지 미리보기 URL 추적 (메모리 누수 방지)
  const objectUrlsRef = useRef<Set<string>>(new Set());

  // ✅ 컴포넌트 언마운트 시 메모리 정리 (메모리 누수 방지)
  useEffect(() => {
    // cleanup 전에 현재 Set의 참조를 복사
    const urlsToClean = objectUrlsRef.current;
    return () => {
      // objectUrls 정리
      urlsToClean.forEach((url) => {
        URL.revokeObjectURL(url);
      });
      urlsToClean.clear();
      console.log('✅ [ProductEdit] Component unmount: Memory cleanup completed');
    };
  }, []);

  // ✅ useCallback 적용
  const handleMainImageUpload = useCallback(
    async (file: File) => {
      try {
        setMainImageUploading(true);
        console.log('Starting main image upload...');

        // ✅ 기존 preview URL 해제 (메모리 누수 방지)
        const existingPreview = getValues('mainImagePreview');
        if (existingPreview && existingPreview.startsWith('blob:')) {
          URL.revokeObjectURL(existingPreview);
          objectUrlsRef.current.delete(existingPreview);
        }

        const imageUrl = URL.createObjectURL(file);
        objectUrlsRef.current.add(imageUrl); // URL 추적
        setValue('mainImage', file);
        setValue('mainImagePreview', imageUrl);

        // products-tmp 버킷에 즉시 업로드
        const sellerId = await getSellerId();
        if (!sellerId) {
          throw new Error(t('messages.sellerInfoNotFound', { ns: 'products' }));
        }
        const uploadResult = await uploadProductImageToTmp(file, sellerId, false);

        console.log('✅ Main image upload completed:', uploadResult.url);
        setValue('mainImageUrl', uploadResult.url);
      } catch (error) {
        console.error('Main image upload failed:', error);
        alert(t('messages.imageUploadFailedRetry', { ns: 'products' }));
      } finally {
        setMainImageUploading(false);
      }
    },
    [getValues, setValue, t, getSellerId]
  );

  // ✅ useCallback 적용
  const handleMainImageDelete = useCallback(async () => {
    try {
      // 실제 파일 삭제
      if (getValues('mainImageUrl')) {
        const sellerId = await getSellerId();
        if (sellerId) {
          const deleted = await deleteImageFromTmpStorage(getValues('mainImageUrl'), sellerId);
          if (deleted) {
            console.log('✅ Main image file deletion completed');
          }
        }
      }

      // ✅ preview URL 해제 (메모리 누수 방지)
      const previewUrl = getValues('mainImagePreview');
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
        objectUrlsRef.current.delete(previewUrl);
      }

      // UI 상태 초기화
      setValue('mainImage', null);
      setValue('mainImagePreview', '');
      setValue('mainImageUrl', '');
    } catch (error) {
      console.error('Main image deletion failed:', error);
    }
  }, [getValues, setValue, getSellerId]);

  // ✅ useCallback 적용
  const handleCoverImagesUpload = useCallback(
    async (files: File[]) => {
      try {
        setCoverImagesUploading(true);
        console.log('Starting cover images upload...', files.length);

        const sellerId = await getSellerId();
        if (!sellerId) {
          throw new Error(t('messages.sellerInfoNotFound', { ns: 'products' }));
        }

        const uploadResults = await uploadMultipleProductImages(files, sellerId, false);
        const uploadedUrls = uploadResults.map((result) => result.url);

        console.log('✅ Cover images upload completed:', uploadedUrls);

        const currentUrls = getValues('detailImageUrls') || [];
        setValue('detailImageUrls', [...currentUrls, ...uploadedUrls]);
      } catch (error) {
        console.error('Cover images upload failed:', error);
        alert(t('messages.imageUploadFailedRetry', { ns: 'products' }));
      } finally {
        setCoverImagesUploading(false);
      }
    },
    [getValues, setValue, t, getSellerId]
  );

  // ✅ useCallback 적용
  const handleCoverImageDelete = useCallback(
    async (index: number) => {
      try {
        const urls = getValues('detailImageUrls') || [];
        const urlToDelete = urls[index];

        if (urlToDelete) {
          const sellerId = await getSellerId();
          if (sellerId) {
            await deleteImageFromTmpStorage(urlToDelete, sellerId);
          }
        }

        const newUrls = urls.filter((_, i) => i !== index);
        setValue('detailImageUrls', newUrls);
        console.log('✅ Cover image deletion completed');
      } catch (error) {
        console.error('Cover image deletion failed:', error);
      }
    },
    [getValues, setValue, getSellerId]
  );

  // ✅ useCallback 적용
  const handleCoverImageReorder = useCallback(
    (newOrder: string[]) => {
      setValue('detailImageUrls', newOrder);
      console.log('✅ Cover image reordering completed:', newOrder);
    },
    [setValue]
  );

  return {
    handleMainImageUpload,
    handleMainImageDelete,
    handleCoverImagesUpload,
    handleCoverImageDelete,
    handleCoverImageReorder,
    mainImageUploading,
    coverImagesUploading,
    isEditorUploading,
    setIsEditorUploading,
  };
}
