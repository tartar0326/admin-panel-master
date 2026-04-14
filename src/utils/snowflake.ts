/**
 * Snowflake ID generation utility.
 * In production, IDs are generated via PostgreSQL `generate_snowflake(now())`.
 * This utility provides client-side fallback using timestamp + random suffix.
 */

function generateSingleSnowflakeId(): string {
  const timestamp = BigInt(Date.now()) << BigInt(22);
  const random = BigInt(Math.floor(Math.random() * 0xfffff));
  return String(timestamp | random);
}

export function generateSnowflakeIds(count: number): string[] {
  return Array.from({ length: count }, () => generateSingleSnowflakeId());
}

export function generateSnowflakeId(): string {
  return generateSingleSnowflakeId();
}
