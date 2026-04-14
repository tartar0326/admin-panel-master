import { memo } from 'react';
import { Product } from '@/app/feature/products/hooks/useProductList';
import { ExpandedRowWrapper } from './ExpandedRowWrapper';

type StockCellProps = {
  product: Product;
  isExpanded: boolean;
};

const StockBadge = memo(({ stock }: { stock: number }) => (
  <span
    className={`text-sm font-bold px-2 py-0.5 rounded ${
      stock > 0 ? 'text-gray-900 bg-gray-100' : 'text-red-700 bg-red-50 border border-red-200'
    }`}
  >
    {stock}
  </span>
));

StockBadge.displayName = 'StockBadge';

export const StockCell = memo(({ product, isExpanded }: StockCellProps) => {
  if (isExpanded) {
    return (
      <ExpandedRowWrapper>
        <StockBadge stock={product.stock} />
      </ExpandedRowWrapper>
    );
  }

  if (product.isGroup) {
    if (product.krProduct) {
      return <StockBadge stock={product.krProduct.stock} />;
    }
    return <span className="text-sm text-black">-</span>;
  }

  return <StockBadge stock={product.stock} />;
});

StockCell.displayName = 'StockCell';
