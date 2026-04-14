export type ImageDto = {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
  storage_key?: string;
  storage_path?: string;
}

export type ReviewImageDto = ImageDto & {
  order?: number;
}