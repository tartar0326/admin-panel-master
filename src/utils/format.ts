export function formatNumber(value: number): string {
  if (isNaN(value)) return '';
  return value.toLocaleString('ko-KR');
}

export function parseFormattedNumber(value: string): number {
  const cleaned = value.replace(/[^0-9.-]/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}
