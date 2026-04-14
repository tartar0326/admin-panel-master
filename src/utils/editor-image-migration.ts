'use server';

/**
 * Copies an image from a temporary/draft location to a permanent product path in Supabase Storage.
 * @param filePath - Source file path in storage (relative)
 * @param sellerId - Seller ID used as part of the destination path
 * @param isPublic - Whether the destination bucket is public
 * @param marketId - Market ID used as part of the destination path
 * @param productId - Product ID used as part of the destination path
 * @returns The new public URL of the copied image
 */
export async function validateTmpFiles(
  urls: string[],
  strict: boolean
): Promise<{ valid: boolean; invalidUrls: string[] }> {
  const { supabaseAdmin } = await import('@/lib/supabaseClient');
  const invalidUrls: string[] = [];

  for (const url of urls) {
    const marker = '/object/public/products-tmp/';
    const idx = url.indexOf(marker);
    if (idx === -1) continue;

    const filePath = url.slice(idx + marker.length).split('?')[0];
    const { data, error } = await supabaseAdmin.storage.from('products-tmp').list(
      filePath.includes('/') ? filePath.substring(0, filePath.lastIndexOf('/')) : '',
      { search: filePath.includes('/') ? filePath.substring(filePath.lastIndexOf('/') + 1) : filePath }
    );

    if (error || !data || data.length === 0) {
      invalidUrls.push(url);
      if (strict) {
        return { valid: false, invalidUrls };
      }
    }
  }

  return { valid: invalidUrls.length === 0, invalidUrls };
}

function parseImgUrls(html: string): string[] {
  const urls: string[] = [];
  const regex = /<img[^>]+src="([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    urls.push(match[1]);
  }
  return urls;
}

export async function migrateEditorImages(
  html: string,
  sellerId: string,
  _isPublic: boolean,
  marketId: string,
  productId: string
): Promise<{ newContent: string; migratedUrls: string[] }> {
  if (!html || !html.trim()) {
    return { newContent: html, migratedUrls: [] };
  }

  const imgUrls = parseImgUrls(html);
  const tmpUrls = imgUrls.filter((url) => url.includes('products-tmp'));

  if (tmpUrls.length === 0) {
    return { newContent: html, migratedUrls: [] };
  }

  let newContent = html;
  const migratedUrls: string[] = [];

  for (const originalUrl of tmpUrls) {
    try {
      const marker = '/object/public/products-tmp/';
      const idx = originalUrl.indexOf(marker);
      if (idx === -1) continue;

      const filePath = originalUrl.slice(idx + marker.length).split('?')[0];
      const newUrl = await copyImageToProduct(filePath, sellerId, true, marketId, productId);
      if (newUrl && newUrl !== originalUrl) {
        newContent = newContent.split(originalUrl).join(newUrl);
        migratedUrls.push(newUrl);
      }
    } catch (err) {
      console.error('[migrateEditorImages] Failed to migrate:', originalUrl, err);
    }
  }

  return { newContent, migratedUrls };
}

export async function copyImageToProduct(
  filePath: string,
  sellerId: string,
  _isPublic: boolean,
  marketId: string,
  productId: string
): Promise<string> {
  const { supabaseAdmin } = await import('@/lib/supabaseClient');

  const sourceBucket = 'product-images';
  const destBucket = 'product-images';
  const fileName = filePath.split('/').pop() ?? filePath;
  const destPath = `${sellerId}/${marketId}/${productId}/${fileName}`;

  // Download source
  const { data: fileData, error: downloadError } = await supabaseAdmin.storage
    .from(sourceBucket)
    .download(filePath);

  if (downloadError || !fileData) {
    console.error('[copyImageToProduct] Download error:', downloadError);
    // Return original URL if copy fails
    const { data: urlData } = supabaseAdmin.storage.from(sourceBucket).getPublicUrl(filePath);
    return urlData.publicUrl;
  }

  // Upload to destination
  const { error: uploadError } = await supabaseAdmin.storage
    .from(destBucket)
    .upload(destPath, fileData, { upsert: true });

  if (uploadError) {
    console.error('[copyImageToProduct] Upload error:', uploadError);
    const { data: urlData } = supabaseAdmin.storage.from(sourceBucket).getPublicUrl(filePath);
    return urlData.publicUrl;
  }

  const { data: urlData } = supabaseAdmin.storage.from(destBucket).getPublicUrl(destPath);
  return urlData.publicUrl;
}
