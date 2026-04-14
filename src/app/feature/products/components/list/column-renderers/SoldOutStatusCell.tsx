import { memo } from 'react';
import { Product } from '@/app/feature/products/hooks/useProductList';
import { ExpandedRowWrapper } from './ExpandedRowWrapper';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';

type SoldOutStatusCellProps = {
  product: Product;
  isExpanded: boolean;
};

const SoldOutBadge = memo(({ isSoldOut, t }: { isSoldOut: boolean; t: (key: string) => string }) => (
  <span
    className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full whitespace-nowrap border ${
      !isSoldOut ? 'bg-blue-100 text-blue-800 border-blue-200' : 'bg-rose-100 text-rose-800 border-rose-300'
    }`}
  >
    {!isSoldOut ? t('status.onSale') : t('status.soldOut')}
  </span>
));

SoldOutBadge.displayName = 'SoldOutBadge';

export const SoldOutStatusCell = memo(({ product, isExpanded }: SoldOutStatusCellProps) => {
  const { t } = useSafeTranslation('products');

  if (isExpanded) {
    return (
      <ExpandedRowWrapper>
        <SoldOutBadge isSoldOut={product.isSoldOut} t={t} />
      </ExpandedRowWrapper>
    );
  }

  if (product.isGroup) {
    if (product.krProduct) {
      return <SoldOutBadge isSoldOut={product.krProduct.isSoldOut} t={t} />;
    }
    return <span className="text-xs text-black">-</span>;
  }

  return <SoldOutBadge isSoldOut={product.isSoldOut} t={t} />;
});

SoldOutStatusCell.displayName = 'SoldOutStatusCell';
