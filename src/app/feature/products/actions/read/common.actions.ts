'use server';

import * as readService from '@/app/feature/products/services/read.service';

export async function getMarketAddresses(marketId: string) {
  return readService.getMarketAddresses(marketId);
}

export async function getShippingCompanies(country?: 'KR' | 'VN' | 'US' | 'JP' | 'CN') {
  return readService.getShippingCompanies(country);
}

export async function getDefaultShippingInfo(marketId?: string) {
  return readService.getDefaultShippingInfo(marketId);
}
