import { Redis } from '@upstash/redis';

if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
  console.warn('[Redis] UPSTASH_REDIS_REST_URL 또는 UPSTASH_REDIS_REST_TOKEN이 설정되지 않았습니다. 캐시가 비활성화됩니다.');
}

export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL ?? '',
  token: process.env.UPSTASH_REDIS_REST_TOKEN ?? '',
});
