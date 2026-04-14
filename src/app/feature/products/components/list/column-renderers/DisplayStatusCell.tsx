import { memo } from 'react';
import { Product } from '@/app/feature/products/hooks/useProductList';
import { ExpandedRowWrapper } from './ExpandedRowWrapper';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';

type DisplayStatusCellProps = {
  product: Product;
  isExpanded: boolean;
};

const StatusBadge = memo(({ status, t }: { status: string; t: (key: string) => string }) => (
  <span
    className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full whitespace-nowrap border ${
      status === 'selling'
        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
        : 'bg-gray-100 text-gray-700 border-gray-300'
    }`}
  >
    {status === 'selling' ? t('status.displaying') : t('status.stopped')}
  </span>
));

StatusBadge.displayName = 'StatusBadge';

export const DisplayStatusCell = memo(({ product, isExpanded }: DisplayStatusCellProps) => {
  const { t } = useSafeTranslation('products');

  if (isExpanded) {
    return (
      <ExpandedRowWrapper>
        <StatusBadge status={product.status} t={t} />
      </ExpandedRowWrapper>
    );
  }

  if (product.isGroup) {
    return (
      <div className="flex flex-col gap-1">
        {product.krProduct && (
          <span
            className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded whitespace-nowrap border ${
              product.krProduct.status === 'selling'
                ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                : 'bg-gray-100 text-gray-700 border-gray-300'
            }`}
          >
            KR: {product.krProduct.status === 'selling' ? t('status.displayShort') : t('status.stoppedShort')}
          </span>
        )}
        {product.vnProduct && (
          <span
            className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded whitespace-nowrap border ${
              product.vnProduct.status === 'selling'
                ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                : 'bg-gray-100 text-gray-700 border-gray-300'
            }`}
          >
            VN: {product.vnProduct.status === 'selling' ? t('status.displayShort') : t('status.stoppedShort')}
          </span>
        )}
      </div>
    );
  }

  return <StatusBadge status={product.status} t={t} />;
});

DisplayStatusCell.displayName = 'DisplayStatusCell';
