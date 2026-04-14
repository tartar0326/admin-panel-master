/**
 * 브라우저에서 products-tmp 버킷으로 상품 이미지 업로드 (5MB 이하로 압축 후 전송)
 */
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { compressImageFileToMaxSize } from '@/utils/image-compress';
import { MAX_IMAGE_UPLOAD_BYTES } from '@/utils/image-upload-constants';

let browserClient: SupabaseClient | null = null;

function getBrowserSupabase(): SupabaseClient {
  if (browserClient) return browserClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY가 필요합니다.');
  }
  browserClient = createClient(url, key);
  return browserClient;
}

function tmpPathFromPublicUrl(url: string): string | null {
  const marker = '/products-tmp/';
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length).split('?')[0]);
}

export async function uploadProductImageToTmp(
  file: File,
  sellerId: string,
  _isEditMode?: boolean
): Promise<{ url: string }> {
  const compressed = await compressImageFileToMaxSize(file, MAX_IMAGE_UPLOAD_BYTES);
  const supabase = getBrowserSupabase();
  const ext =
    compressed.name.split('.').pop()?.toLowerCase() || 'jpg';
  const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext) ? ext : 'jpg';
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 12)}.${safeExt}`;
  const path = `${sellerId}/${fileName}`;

  const { error } = await supabase.storage.from('products-tmp').upload(path, compressed, {
    contentType: compressed.type || 'image/jpeg',
    upsert: false,
  });
  if (error) throw error;

  const {
    data: { publicUrl },
  } = supabase.storage.from('products-tmp').getPublicUrl(path);
  return { url: publicUrl };
}

export async function uploadMultipleProductImages(
  files: File[],
  sellerId: string,
  isEditMode?: boolean
): Promise<{ url: string }[]> {
  const results: { url: string }[] = [];
  for (const file of files) {
    results.push(await uploadProductImageToTmp(file, sellerId, isEditMode));
  }
  return results;
}

export async function deleteImageFromTmpStorage(
  url: string,
  sellerId: string,
  _isEditMode?: boolean
): Promise<boolean> {
  const path = tmpPathFromPublicUrl(url);
  if (!path || !path.startsWith(`${sellerId}/`)) {
    console.warn('[deleteImageFromTmpStorage] invalid path or seller:', path);
    return false;
  }
  const supabase = getBrowserSupabase();
  const { error } = await supabase.storage.from('products-tmp').remove([path]);
  if (error) {
    console.error('[deleteImageFromTmpStorage]', error);
    return false;
  }
  return true;
}

export async function deleteMultipleImagesFromTmpStorage(
  urls: string[],
  sellerId: string,
  isEditMode?: boolean
): Promise<void> {
  const paths = urls
    .map((u) => tmpPathFromPublicUrl(u))
    .filter((p): p is string => !!p && p.startsWith(`${sellerId}/`));
  if (paths.length === 0) return;
  const supabase = getBrowserSupabase();
  const { error } = await supabase.storage.from('products-tmp').remove(paths);
  if (error) {
    console.error('[deleteMultipleImagesFromTmpStorage]', error);
  }
}
