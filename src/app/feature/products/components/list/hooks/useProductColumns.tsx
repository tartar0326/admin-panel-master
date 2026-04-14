import { useMemo, useCallback } from 'react';
import { Product } from '@/app/feature/products/hooks/useProductList';
import {
  ProductCodeCell,
  EditLinkCell,
  ProductImageCell,
  ProductNameCell,
  SkuCell,
  PriceInfoCell,
  DisplayStatusCell,
  SoldOutStatusCell,
  StockCell,
  CreatedDateCell,
} from '@/app/feature/products/components/list/column-renderers';

type UseProductColumnsParams = {
  t: (key: string) => string;
  selectedCountry: 'korea' | 'vietnam';
};

export const useProductColumns = ({ t, selectedCountry }: UseProductColumnsParams) => {
  const checkIsExpanded = useCallback((product: Product) => {
    return product.id.startsWith('expanded-');
  }, []);

  const columns = useMemo(() => {
    const stockHeader = t('list.columns.stock');
    const allColumns = [
      {
        header: t('list.columns.productCode'),
        width: 150,
        render: (row: Product) => <ProductCodeCell product={row} isExpanded={checkIsExpanded(row)} />,
      },
      {
        header: t('list.columns.edit'),
        width: 100,
        render: (row: Product) => <EditLinkCell product={row} isExpanded={checkIsExpanded(row)} />,
      },
      {
        header: t('sections.images'),
        width: 80,
        render: (row: Product) => <ProductImageCell product={row} isExpanded={checkIsExpanded(row)} />,
      },
      {
        header: t('fields.productName'),
        width: 270,
        align: 'left' as const,
        render: (row: Product) => <ProductNameCell product={row} isExpanded={checkIsExpanded(row)} />,
      },
      {
        header: t('list.columns.sellerCode'),
        width: 120,
        render: (row: Product) => <SkuCell product={row} isExpanded={checkIsExpanded(row)} />,
      },
      {
        header: t('list.columns.priceInfo'),
        width: 280,
        render: (row: Product) => <PriceInfoCell product={row} isExpanded={checkIsExpanded(row)} />,
      },
      {
        header: t('list.columns.displayStatus'),
        width: 100,
        render: (row: Product) => <DisplayStatusCell product={row} isExpanded={checkIsExpanded(row)} />,
      },
      {
        header: t('list.columns.soldOutStatus'),
        width: 100,
        render: (row: Product) => <SoldOutStatusCell product={row} isExpanded={checkIsExpanded(row)} />,
      },
      {
        header: stockHeader,
        width: 80,
        render: (row: Product) => <StockCell product={row} isExpanded={checkIsExpanded(row)} />,
      },
      {
        header: t('list.columns.registrationDate'),
        width: 120,
        render: (row: Product) => <CreatedDateCell product={row} isExpanded={checkIsExpanded(row)} />,
      },
    ];

    // 베트남 탭에서는 재고 컬럼 제거
    if (selectedCountry === 'vietnam') {
      return allColumns.filter((col) => col.header !== stockHeader);
    }

    return allColumns;
  }, [t, selectedCountry, checkIsExpanded]);

  return columns;
};
