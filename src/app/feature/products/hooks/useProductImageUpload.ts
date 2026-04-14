import { useCallback, useEffect, MutableRefObject } from 'react';
import { UseFormGetValues, UseFormSetValue } from 'react-hook-form';
import { toast } from '@/utils/toast';
import { LocalProductFormData } from '@/app/feature/products/components/new';
import {
  deleteImageFromTmpStorage,
  deleteMultipleImagesFromTmpStorage,
  uploadMultipleProductImages,
  uploadProductImageToTmp,
} from '@/utils/supabase/client-image-upload';
import { getSellerId } from '@/utils/product-form-utils';

interface UseProductImageUploadProps {
  getValues: UseFormGetValues<LocalProductFormData>;
  setValue: UseFormSetValue<LocalProductFormData>;
  setMainImageUploading: (value: boolean) => void;
  setCoverImagesUploading: (value: boolean) => void;
  objectUrlsRef: MutableRefObject<Set<string>>;
  isFormSubmitted: boolean;
}

export function useProductImageUpload({
  getValues,
  setValue,
  setMainImageUploading,
  setCoverImagesUploading,
  objectUrlsRef,
  isFormSubmitted,
}: UseProductImageUploadProps) {
  // Main Image Upload
  const handleMainImageUpload = useCallback(
    async (file: File) => {
      try {
        setMainImageUploading(true);
        console.log('Main image upload starting...');

        const existingPreview = getValues('mainImagePreview');
        if (existingPreview && existingPreview.startsWith('blob:')) {
          URL.revokeObjectURL(existingPreview);
          objectUrlsRef.current.delete(existingPreview);
        }

        const imageUrl = URL.createObjectURL(file);
        objectUrlsRef.current.add(imageUrl);
        setValue('mainImage', file);
        setValue('mainImagePreview', imageUrl);

        const sellerId = await getSellerId();
        if (!sellerId) {
          throw new Error('Seller information not found.');
        }
        const uploadResult = await uploadProductImageToTmp(file, sellerId, false);

        console.log('✅ Main image upload complete:', uploadResult.url);
        setValue('mainImageUrl', uploadResult.url);
      } catch (error) {
        console.error('Main image upload failed:', error);
        toast.error('Image upload failed. Please try again.');
      } finally {
        setMainImageUploading(false);
      }
    },
    [getValues, setValue, setMainImageUploading, objectUrlsRef]
  );

  // Main Image Delete
  const handleMainImageDelete = useCallback(async () => {
    try {
      if (getValues('mainImageUrl')) {
        const sellerId = await getSellerId();
        if (sellerId) {
          const deleted = await deleteImageFromTmpStorage(getValues('mainImageUrl'), sellerId, false);
          if (deleted) {
            console.log('✅ Main image file deletion complete');
          }
        }
      }

      const previewUrl = getValues('mainImagePreview');
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
        objectUrlsRef.current.delete(previewUrl);
      }

      setValue('mainImage', null);
      setValue('mainImagePreview', '');
      setValue('mainImageUrl', '');
    } catch (error) {
      console.error('Main image deletion failed:', error);
    }
  }, [getValues, setValue, objectUrlsRef]);

  // Cover Images Upload
  const handleCoverImagesUpload = useCallback(
    async (files: File[]) => {
      try {
        setCoverImagesUploading(true);
        console.log('Cover images upload starting...', files.length);

        const sellerId = await getSellerId();
        if (!sellerId) {
          throw new Error('Seller information not found.');
        }

        const uploadResults = await uploadMultipleProductImages(files, sellerId, false);
        const uploadedUrls = uploadResults.map((result) => result.url);

        console.log('✅ Cover images upload complete:', uploadedUrls);

        const currentUrls = getValues('detailImageUrls') || [];
        setValue('detailImageUrls', [...currentUrls, ...uploadedUrls]);
      } catch (error) {
        console.error('Cover images upload failed:', error);
        toast.error('Image upload failed. Please try again.');
      } finally {
        setCoverImagesUploading(false);
      }
    },
    [getValues, setValue, setCoverImagesUploading]
  );

  // Cover Image Delete
  const handleCoverImageDelete = useCallback(
    async (index: number) => {
      try {
        const urls = getValues('detailImageUrls') || [];
        const urlToDelete = urls[index];

        if (urlToDelete) {
          const sellerId = await getSellerId();
          if (sellerId) {
            await deleteImageFromTmpStorage(urlToDelete, sellerId, false);
          }
        }

        const newUrls = urls.filter((_, i) => i !== index);
        setValue('detailImageUrls', newUrls);
        console.log('✅ Cover image deletion complete');
      } catch (error) {
        console.error('Cover image deletion failed:', error);
      }
    },
    [getValues, setValue]
  );

  // Cover Image Reorder
  const handleCoverImageReorder = useCallback(
    (newOrder: string[]) => {
      setValue('detailImageUrls', newOrder);
      console.log('✅ Cover image reorder complete:', newOrder);
    },
    [setValue]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (!isFormSubmitted) {
        const cleanupFiles = async () => {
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
                await deleteMultipleImagesFromTmpStorage(allUploadedUrls, sellerId, false);
                console.log('✅ Temp file cleanup completed on unmount');
              } catch (error) {
                console.error('🚨 Temp file cleanup failed:', error);
              }
            }
          }
        };
        cleanupFiles();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFormSubmitted]); // getValues is stable enough or used in callback

  return {
    handleMainImageUpload,
    handleMainImageDelete,
    handleCoverImagesUpload,
    handleCoverImageDelete,
    handleCoverImageReorder,
  };
}
