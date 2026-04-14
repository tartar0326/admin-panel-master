// 서버 액션은 각 하위 파일(common.actions, get-products.action 등)에 'use server' 있음. 배럴만 re-export.
export { getMarketAddresses, getShippingCompanies, getDefaultShippingInfo } from './read/common.actions';
export { getProducts } from './read/get-products.action';
export { getProductById } from './read/get-product-by-id.action';
export {
  checkLinkedProducts,
  generateProductExcel,
  getProductDescriptionsForRerender,
  getProductDisplayNameTranslations,
  getKrProductBasicInfo,
  getKrProductDescriptions,
  getKrProductShippingInfo,
  getKrProductOptions,
  getKrProductVariants,
  getKrPairedProductData,
} from './read/legacy.actions';
