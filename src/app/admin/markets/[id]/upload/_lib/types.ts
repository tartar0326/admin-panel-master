export type UploadMode = "sabangnet" | "moocent" | "ably";

export interface UploadResult {
  productCode: string;
  success: boolean;
  error?: string;
  vnProductId?: string;
}

export interface UploadResults {
  successCount: number;
  failCount: number;
  results: UploadResult[];
}
