import { Product } from '@/app/feature/products/hooks/useProductList';

/**
 * 선택된 상품들의 실제 ID 추출 (그룹 상품 포함)
 */
export const extractProductIds = (selectedProds: Product[]): string[] => {
  const ids: string[] = [];

  selectedProds.forEach((prod) => {
    // 확장된 상품인 경우 originalId 사용
    if (prod.id.startsWith('expanded-')) {
      const originalId = (prod as Product & { originalId?: string }).originalId;
      if (originalId) {
        ids.push(originalId);
      }
    }
    // 그룹 상품인 경우 내부의 모든 상품 ID 추출
    else if (prod.isGroup) {
      if (prod.krProduct) {
        ids.push(prod.krProduct.id);
      }
      if (prod.vnProduct) {
        ids.push(prod.vnProduct.id);
      }
    }
    // 일반 상품
    else {
      ids.push(prod.id);
    }
  });

  return ids;
};

/**
 * 그룹화된 상품에 확장된 하위 상품들 추가
 */
export const expandProducts = (products: Product[], expandedGroups: Set<string>): Product[] => {
  const result: Product[] = [];

  products.forEach((product) => {
    result.push(product);

    // 그룹화된 상품이고 확장된 경우, 하위 상품들 추가
    if (product.isGroup && expandedGroups.has(product.id)) {
      if (product.krProduct) {
        result.push({
          ...product.krProduct,
          id: `expanded-${product.id}-kr`,
          originalId: product.krProduct.id,
        } as Product & { originalId: string });
      }
      if (product.vnProduct) {
        result.push({
          ...product.vnProduct,
          id: `expanded-${product.id}-vn`,
          originalId: product.vnProduct.id,
        } as Product & { originalId: string });
      }
    }
  });

  return result;
};

/**
 * 행의 클래스명 계산
 */
export const getRowClassName = (row: Product): string => {
  // 그룹화된 상품인 경우
  if (row.isGroup) {
    return 'bg-gradient-to-r from-blue-50/50 to-indigo-50/30 border-l-4 border-l-blue-600 font-medium';
  }
  // 확장된 하위 상품인 경우
  if (row.id.startsWith('expanded-')) {
    return 'bg-blue-50/20';
  }
  // 품절 상품인 경우
  if (row.isSoldOut) {
    return 'bg-red-50/20';
  }
  // 진열 중지 상품인 경우
  if (row.status === 'stopped') {
    return 'bg-gray-50/30';
  }
  return '';
};
