/**
 * 서버 업로드용: 래스터 이미지는 5MB 이하로 압축, 그 외는 5MB 초과 시 거부
 */
import { compressImageBufferToMaxBytes } from '@/lib/image-compress-sharp';
import { MAX_IMAGE_UPLOAD_BYTES } from '@/utils/image-upload-constants';

function extensionFromFileName(name: string): string {
  const ext = name.split('.').pop();
  return ext && ext.length <= 8 ? ext : 'bin';
}

export async function prepareStorageBufferForUpload(file: File): Promise<{
  buffer: Buffer;
  contentType: string;
  fileExtension: string;
}> {
  const arrayBuffer = await file.arrayBuffer();
  let buffer = Buffer.from(arrayBuffer);
  const mime = file.type || 'application/octet-stream';

  if (mime.startsWith('image/') && mime !== 'image/svg+xml') {
    if (buffer.length <= MAX_IMAGE_UPLOAD_BYTES) {
      return {
        buffer,
        contentType: mime,
        fileExtension: extensionFromFileName(file.name),
      };
    }
    const out = await compressImageBufferToMaxBytes(buffer, mime);
    return {
      buffer: out.buffer,
      contentType: out.contentType,
      fileExtension: out.extension,
    };
  }

  if (buffer.length > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error(`파일 크기는 ${MAX_IMAGE_UPLOAD_BYTES / 1024 / 1024}MB 이하여야 합니다.`);
  }

  return {
    buffer,
    contentType: mime,
    fileExtension: extensionFromFileName(file.name),
  };
}
