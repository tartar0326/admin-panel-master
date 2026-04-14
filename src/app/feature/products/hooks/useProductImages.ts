/**
 * 상품 이미지 업로드/삭제 관련 커스텀 훅
 * ProductNew.tsx와 ProductEdit.tsx에서 재사용
 */

import { useState, useCallback } from 'react';
import { UseFormGetValues, UseFormSetValue } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from '@/utils/toast';
import { getSellerId } from '@/utils/product-form-utils';
import {
  deleteImageFromTmpStorage,
  deleteMultipleImagesFromTmpStorage,
  uploadMultipleProductImages,
  uploadProductImageToTmp,
} from '@/utils/supabase/client-image-upload';

interface ProductImageFormData {
  mainImage: File | null;
  mainImagePreview: string;
  mainImageUrl: string;
  detailImages: File[];
  detailImagePreviews: string[];
  detailImageUrls: string[];
}

interface UseProductImagesParams {
  setValue: UseFormSetValue<ProductImageFormData>;
  getValues: UseFormGetValues<ProductImageFormData>;
}

interface UseProductImagesReturn {
  mainImageUploading: boolean;
  coverImagesUploading: boolean;
  handleMainImageUpload: (file: File) => Promise<void>;
  handleMainImageDelete: () => Promise<void>;
  handleCoverImagesUpload: (files: File[]) => Promise<void>;
  handleCoverImageDelete: (index: number) => Promise<void>;
  handleCoverImageReorder: (newOrder: string[]) => void;
  cleanupTempFiles: (isFormSubmitted: boolean) => Promise<void>;
}

export const useProductImages = ({ setValue, getValues }: UseProductImagesParams): UseProductImagesReturn => {
  const { t } = useTranslation('products');
  const [mainImageUploading, setMainImageUploading] = useState(false);
  const [coverImagesUploading, setCoverImagesUploading] = useState(false);

  // 대표 이미지 업로드
  const handleMainImageUpload = useCallback(
    async (file: File) => {
      try {
        setMainImageUploading(true);
        console.log('대표 이미지 업로드 시작...');

        // 기존 preview URL 해제 (메모리 누수 방지)
        const existingPreview = getValues('mainImagePreview');
        if (existingPreview && existingPreview.startsWith('blob:')) {
          URL.revokeObjectURL(existingPreview);
        }

        const imageUrl = URL.createObjectURL(file);
        setValue('mainImage', file);
        setValue('mainImagePreview', imageUrl);

        // products-tmp 버킷에 즉시 업로드
        const sellerId = await getSellerId();
        if (!sellerId) {
          throw new Error(t('messages.sellerInfoNotFound'));
        }
        const uploadResult = await uploadProductImageToTmp(file, sellerId, false);

        console.log('✅ 대표 이미지 업로드 완료:', uploadResult.url);
        setValue('mainImageUrl', uploadResult.url);
      } catch (error) {
        console.error('대표 이미지 업로드 실패:', error);
        toast.error(t('messages.imageUploadFailedRetry'));
      } finally {
        setMainImageUploading(false);
      }
    },
    [setValue, getValues, t]
  );

  // 대표 이미지 삭제
  const handleMainImageDelete = useCallback(async () => {
    try {
      // 실제 파일 삭제
      const mainImageUrl = getValues('mainImageUrl');
      if (mainImageUrl) {
        const sellerId = await getSellerId();
        if (sellerId) {
          const deleted = await deleteImageFromTmpStorage(mainImageUrl, sellerId);
          if (deleted) {
            console.log('✅ 대표 이미지 파일 삭제 완료');
          }
        }
      }

      // preview URL 해제 (메모리 누수 방지)
      const previewUrl = getValues('mainImagePreview');
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }

      // UI 상태 초기화
      setValue('mainImage', null);
      setValue('mainImagePreview', '');
      setValue('mainImageUrl', '');
    } catch (error) {
      console.error('대표 이미지 삭제 실패:', error);
    }
  }, [getValues, setValue]);

  // 커버 이미지 업로드
  const handleCoverImagesUpload = useCallback(
    async (files: File[]) => {
      try {
        setCoverImagesUploading(true);
        console.log('커버 이미지 업로드 시작...', files.length);

        const sellerId = await getSellerId();
        if (!sellerId) {
          throw new Error(t('messages.sellerInfoNotFound'));
        }

        const uploadResults = await uploadMultipleProductImages(files, sellerId, false);
        const uploadedUrls = uploadResults.map((result) => result.url);

        console.log('✅ 커버 이미지 업로드 완료:', uploadedUrls);

        const currentUrls = getValues('detailImageUrls') || [];
        setValue('detailImageUrls', [...currentUrls, ...uploadedUrls]);
      } catch (error) {
        console.error('커버 이미지 업로드 실패:', error);
        toast.error(t('messages.imageUploadFailedRetry'));
      } finally {
        setCoverImagesUploading(false);
      }
    },
    [getValues, setValue, t]
  );

  // 커버 이미지 삭제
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
        console.log('✅ 커버 이미지 삭제 완료');
      } catch (error) {
        console.error('커버 이미지 삭제 실패:', error);
      }
    },
    [getValues, setValue]
  );

  // 커버 이미지 순서 변경
  const handleCoverImageReorder = useCallback(
    (newOrder: string[]) => {
      setValue('detailImageUrls', newOrder);
      console.log('✅ 커버 이미지 순서 변경 완료:', newOrder);
    },
    [setValue]
  );

  // 임시 파일 정리 (컴포넌트 언마운트 시 호출)
  const cleanupTempFiles = useCallback(
    async (isFormSubmitted: boolean) => {
      // 제출되지 않은 경우에만 정리
      if (!isFormSubmitted) {
        const allUploadedUrls: string[] = [];
        const mainImageUrl = getValues('mainImageUrl');
        const detailImageUrls = getValues('detailImageUrls');

        if (mainImageUrl) {
          allUploadedUrls.push(mainImageUrl);
        }
        if (detailImageUrls && detailImageUrls.length > 0) {
          allUploadedUrls.push(...detailImageUrls);
        }

        if (allUploadedUrls.length > 0) {
          const sellerId = await getSellerId();
          if (sellerId) {
            try {
              await deleteMultipleImagesFromTmpStorage(allUploadedUrls, sellerId);
            } catch (error) {
              console.error('🚨 임시 파일 정리 실패:', error);
            }
          }
        }
      }
    },
    [getValues]
  );

  return {
    mainImageUploading,
    coverImagesUploading,
    handleMainImageUpload,
    handleMainImageDelete,
    handleCoverImagesUpload,
    handleCoverImageDelete,
    handleCoverImageReorder,
    cleanupTempFiles,
  };
};
