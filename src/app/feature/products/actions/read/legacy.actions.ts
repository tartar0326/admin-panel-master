'use server';

import * as readService from '@/app/feature/products/services/read.service';

export async function checkLinkedProducts(productIds: string[]) {
  return readService.checkLinkedProducts(productIds);
}

export async function generateProductExcel(productIds: string[]) {
  return readService.generateProductExcel(productIds);
}

export async function getProductDescriptionsForRerender(productIds: string[]) {
  return readService.getProductDescriptionsForRerender(productIds);
}

export async function getProductDisplayNameTranslations(productId: string) {
  return readService.getProductDisplayNameTranslations(productId);
}

export async function getKrProductBasicInfo(krProductId: string) {
  return readService.getKrProductBasicInfo(krProductId);
}

export async function getKrProductDescriptions(krProductId: string) {
  return readService.getKrProductDescriptions(krProductId);
}

export async function getKrProductShippingInfo(krProductId: string) {
  return readService.getKrProductShippingInfo(krProductId);
}

export async function getKrProductOptions(krProductId: string) {
  return readService.getKrProductOptions(krProductId);
}

export async function getKrProductVariants(krProductId: string) {
  return readService.getKrProductVariants(krProductId);
}

export async function getKrPairedProductData(krProductId: string) {
  return readService.getKrPairedProductData(krProductId);
}
