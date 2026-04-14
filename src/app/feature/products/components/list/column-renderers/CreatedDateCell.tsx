import { memo } from 'react';
import { Product } from '@/app/feature/products/hooks/useProductList';
import { formatDate } from '@/utils/product-utils';
import { ExpandedRowWrapper } from './ExpandedRowWrapper';

type CreatedDateCellProps = {
  product: Product;
  isExpanded: boolean;
};

export const CreatedDateCell = memo(({ product, isExpanded }: CreatedDateCellProps) => {
  if (isExpanded) {
    return (
      <ExpandedRowWrapper>
        <span className="text-xs text-black">{formatDate(product.createdAt)}</span>
      </ExpandedRowWrapper>
    );
  }

  return <span className="text-xs text-black">{formatDate(product.createdAt)}</span>;
});

CreatedDateCell.displayName = 'CreatedDateCell';
