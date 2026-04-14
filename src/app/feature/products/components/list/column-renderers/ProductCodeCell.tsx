import { memo } from 'react';
import { Product } from '@/app/feature/products/hooks/useProductList';
import { ExpandedRowWrapper } from './ExpandedRowWrapper';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';
import { useProductListContext } from '@/app/feature/products/components/list/ProductListContext';

type ProductCodeCellProps = {
  product: Product;
  isExpanded: boolean;
};

export const ProductCodeCell = memo(({ product, isExpanded: isExpandedRow }: ProductCodeCellProps) => {
  const { t } = useSafeTranslation('products');
  const { expandedGroups, toggleGroup } = useProductListContext();

  if (isExpandedRow) {
    return (
      <ExpandedRowWrapper>
        <span className="text-xs text-black">{product.productCode}</span>
      </ExpandedRowWrapper>
    );
  }

  if (product.isGroup) {
    const isExpanded = expandedGroups.has(product.id);
    const baseCode = product.productCode.replace(/-KR$|-VN$/, '');
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleGroup(product.id);
          }}
          className="flex items-center justify-center w-7 h-7 rounded-md hover:bg-gray-100 transition-colors border border-gray-200"
          aria-label={isExpanded ? t('buttons.collapse') : t('buttons.expand')}
        >
          <svg
            className={`w-4 h-4 text-black transition-transform ${isExpanded ? 'rotate-90' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
        <span className="text-xs font-bold text-blue-700 bg-blue-50/50 px-2 py-0.5 rounded">{baseCode}</span>
      </div>
    );
  }

  return <span className="text-xs text-black bg-gray-50 px-2 py-0.5 rounded">{product.productCode}</span>;
});

ProductCodeCell.displayName = 'ProductCodeCell';
