export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return '-';
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

export function formatCurrency(amount: number | null | undefined, currency: string = 'KRW'): string {
  if (amount == null) return '-';
  return new Intl.NumberFormat('ko-KR', { style: 'currency', currency }).format(amount);
}

interface ISODateRange {
  createdFrom?: string;
  createdTo?: string;
}

export function createISODateRange(from?: string, to?: string): ISODateRange {
  const range: ISODateRange = {};

  if (from) {
    const date = new Date(from);
    date.setHours(0, 0, 0, 0);
    range.createdFrom = date.toISOString();
  }

  if (to) {
    const date = new Date(to);
    date.setHours(23, 59, 59, 999);
    range.createdTo = date.toISOString();
  }

  return range;
}
