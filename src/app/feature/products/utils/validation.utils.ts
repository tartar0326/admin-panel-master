// Snowflake ID 유효성 검사 함수
export function isValidSnowflakeId(id: string | null | undefined): boolean {
  if (!id || id.trim() === '') return false;
  try {
    BigInt(id);
    return true;
  } catch {
    return false;
  }
}
