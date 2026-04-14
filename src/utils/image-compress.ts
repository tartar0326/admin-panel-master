/**
 * 브라우저에서 이미지를 최대 바이트 이하로 맞추기 (JPEG 재인코딩 + 해상도 축소)
 * 클라이언트 전용 — Canvas / createImageBitmap 사용
 */
import { MAX_IMAGE_UPLOAD_BYTES } from './image-upload-constants';

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('이미지를 불러올 수 없습니다.'));
    };
    img.src = url;
  });
}

async function encodeCanvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('이미지 인코딩에 실패했습니다.'));
      },
      mimeType,
      quality
    );
  });
}

/**
 * 이미지 파일이 maxBytes 이하면 원본 그대로 반환합니다.
 * 초과 시에만 Canvas 재인코딩(WebP 우선, JPEG 폴백)으로 크기를 줄입니다.
 */
export async function compressImageFileToMaxSize(
  file: File,
  maxBytes: number = MAX_IMAGE_UPLOAD_BYTES
): Promise<File> {
  if (!file.type.startsWith('image/')) {
    throw new Error('이미지 파일만 업로드할 수 있습니다.');
  }
  if (file.type === 'image/svg+xml') {
    if (file.size <= maxBytes) return file;
    throw new Error('SVG 파일은 5MB 이하여야 합니다.');
  }

  // 5MB 이하 → 원본 그대로 통과 (불필요한 재인코딩 방지)
  if (file.size <= maxBytes) {
    return file;
  }

  const img = await loadImageElement(file);
  let w = img.naturalWidth;
  let h = img.naturalHeight;
  if (!w || !h) {
    throw new Error('유효하지 않은 이미지 크기입니다.');
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas를 사용할 수 없습니다.');
  }

  let scale = 1;
  const maxSide = 4096;

  for (let attempt = 0; attempt < 24; attempt++) {
    const rw = Math.max(1, Math.round(w * scale));
    const rh = Math.max(1, Math.round(h * scale));
    const side = Math.max(rw, rh);
    const fitScale = side > maxSide ? maxSide / side : 1;
    const cw = Math.max(1, Math.round(rw * fitScale));
    const ch = Math.max(1, Math.round(rh * fitScale));

    canvas.width = cw;
    canvas.height = ch;

    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, 0, 0, cw, ch);

    for (let q = 0.95; q >= 0.40; q -= 0.05) {
      let blob = await encodeCanvasToBlob(canvas, 'image/webp', q);
      let ext = 'webp';
      let finalType = 'image/webp';

      if (blob.type === 'image/png') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        blob = await encodeCanvasToBlob(canvas, 'image/jpeg', q);
        ext = 'jpg';
        finalType = 'image/jpeg';
      }

      if (blob.size <= maxBytes) {
        const base = file.name.replace(/\.[^/.]+$/, '') || 'image';
        return new File([blob], `${base}.${ext}`, {
          type: finalType,
          lastModified: Date.now(),
        });
      }
    }

    scale *= 0.85;
    if (Math.min(w * scale, h * scale) < 320) {
      break;
    }
  }

  throw new Error(
    '이미지를 제한 용량 이하로 줄이지 못했습니다. 크기가 더 작은 원본을 사용해 주세요.'
  );
}
