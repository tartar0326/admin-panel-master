import { memo } from 'react';
import { Product } from '@/app/feature/products/hooks/useProductList';
import { ExpandedRowWrapper } from './ExpandedRowWrapper';

type ProductNameCellProps = {
  product: Product;
  isExpanded: boolean;
};

export const ProductNameCell = memo(({ product, isExpanded }: ProductNameCellProps) => {
  if (isExpanded) {
    return (
      <div className="flex items-start pl-8 relative whitespace-normal">
        <div className="absolute left-0 top-0 bottom-0 w-px bg-gray-300"></div>
        <div className="absolute left-0 top-1/2 w-2 h-px bg-gray-300"></div>
        <span className="text-sm font-medium text-black ml-2 line-clamp-3 break-words">{product.name}</span>
      </div>
    );
  }

  if (product.isGroup) {
    return (
      <div className="flex items-start gap-2 whitespace-normal">
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-semibold bg-gradient-to-r from-blue-100 to-indigo-100 text-blue-800 rounded-md border border-blue-200 flex-shrink-0">
          그룹
        </span>
        <span className="text-sm font-semibold text-gray-900 line-clamp-3 break-words">{product.name}</span>
      </div>
    );
  }

  return (
    <span className="text-sm font-medium text-gray-800 line-clamp-3 break-words whitespace-normal">{product.name}</span>
  );
});

ProductNameCell.displayName = 'ProductNameCell';
