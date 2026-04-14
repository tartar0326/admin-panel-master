/**
 * DB/API 결과가 배열 또는 { rows: T[] } 형태일 때 일관되게 T[] 로 반환.
 * 형식이 달라져도 런타임 에러를 줄이기 위해 사용.
 */
export function normalizeRows<T = unknown>(result: unknown): T[] {
  if (result == null) return [];
  if (Array.isArray(result)) return result as T[];
  if (typeof result === "object" && "rows" in result) {
    const r = (result as { rows?: unknown }).rows;
    return Array.isArray(r) ? (r as T[]) : [];
  }
  if (typeof result === "object") return [result] as T[];
  return [];
}
