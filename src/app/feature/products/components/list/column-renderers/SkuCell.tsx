import { memo } from 'react';
import { Product } from '@/app/feature/products/hooks/useProductList';
import { ExpandedRowWrapper } from './ExpandedRowWrapper';

type SkuCellProps = {
  product: Product;
  isExpanded: boolean;
};

export const SkuCell = memo(({ product, isExpanded }: SkuCellProps) => {
  if (isExpanded) {
    return (
      <ExpandedRowWrapper>
        <span className="text-xs text-black">{product.sku || '-'}</span>
      </ExpandedRowWrapper>
    );
  }

  return <span className="text-xs text-black">{product.sku || '-'}</span>;
});

SkuCell.displayName = 'SkuCell';
