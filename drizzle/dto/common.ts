export const Country = {
  VN: 'VN',
  KR: 'KR',
  US: 'US',
  JP: 'JP',
  CN: 'CN',
} as const;
export type Country = (typeof Country)[keyof typeof Country];

export const Currency = {
  VND: 'VND',
  KRW: 'KRW',
  USD: 'USD',
  JPY: 'JPY',
  CNY: 'CNY',
} as const;
export type Currency = (typeof Currency)[keyof typeof Currency];

export const Language = {
  VI: 'vi',
  KO: 'ko',
  EN: 'en',
  JA: 'ja',
  ZH: 'zh',
  AA: 'aa',
} as const;
export type Language = (typeof Language)[keyof typeof Language];
