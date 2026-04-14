export interface ImageDimensions {
  width: number;
  height: number;
}

export function getImageDimensions(url: string): Promise<ImageDimensions> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

export async function getMultipleImageDimensions(
  urls: string[]
): Promise<Array<ImageDimensions & { url: string }>> {
  const results = await Promise.allSettled(
    urls.map(async (url) => {
      const dims = await getImageDimensions(url);
      return { url, ...dims };
    })
  );

  return results
    .filter((r): r is PromiseFulfilledResult<ImageDimensions & { url: string }> => r.status === 'fulfilled')
    .map((r) => r.value);
}
