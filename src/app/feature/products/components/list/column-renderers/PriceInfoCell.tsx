import { memo } from 'react';
import { Product } from '@/app/feature/products/hooks/useProductList';
import { formatCurrency } from '@/utils/product-utils';
import { ExpandedRowWrapper } from './ExpandedRowWrapper';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';

type PriceInfoCellProps = {
  product: Product;
  isExpanded: boolean;
};

const PriceDisplay = memo(
  ({
    price,
    discountedPrice,
    currency,
    t,
  }: {
    price: number;
    discountedPrice: number | null;
    currency: string;
    t: (key: string) => string;
  }) => {
    const currentPrice = discountedPrice ? price - discountedPrice : price;

    return (
      <div className="text-xs space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-black w-16">{t('price.salePrice')}</span>
          <span className="font-medium">{formatCurrency(price, currency)}</span>
        </div>
        {!discountedPrice ? (
          <div className="flex items-center gap-2">
            <span className="text-black w-16">{t('price.discountPrice')}</span>
            <span className="text-red-600 font-semibold bg-red-50 px-1.5 py-0.5 rounded">-</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-black w-16">{t('price.discountPrice')}</span>
            <span className="text-red-600 font-semibold bg-red-50 px-1.5 py-0.5 rounded">
              {formatCurrency(discountedPrice, currency)}
            </span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <span className="text-black w-16">{t('price.currentPrice')}</span>
          <span className="font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
            {formatCurrency(currentPrice, currency)}
          </span>
        </div>
      </div>
    );
  }
);

PriceDisplay.displayName = 'PriceDisplay';

export const PriceInfoCell = memo(({ product, isExpanded }: PriceInfoCellProps) => {
  const { t } = useSafeTranslation('products');

  if (isExpanded) {
    const currentPrice = product.discountedPrice ? product.price - product.discountedPrice : product.price;
    return (
      <ExpandedRowWrapper>
        <div className="text-xs space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-black w-16">{t('price.salePrice')}</span>
            <span className="font-medium">{formatCurrency(product.price, product.currency)}</span>
          </div>
          {product.discountedPrice && (
            <div className="flex items-center gap-2">
              <span className="text-black w-16">{t('price.currentPrice')}</span>
              <span className="font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                {formatCurrency(currentPrice, product.currency)}
              </span>
            </div>
          )}
        </div>
      </ExpandedRowWrapper>
    );
  }

  if (product.isGroup && product.krProduct) {
    const currentPrice = product.krProduct.discountedPrice
      ? product.krProduct.price - product.krProduct.discountedPrice
      : product.krProduct.price;
    return (
      <div className="text-xs space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-black w-16">{t('price.salePrice')}</span>
          <span className="font-medium">{formatCurrency(product.krProduct.price, product.krProduct.currency)}</span>
        </div>
        {product.krProduct.discountedPrice && (
          <div className="flex items-center gap-2">
            <span className="text-black w-16">{t('price.currentPrice')}</span>
            <span className="font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
              {formatCurrency(currentPrice, product.krProduct.currency)}
            </span>
          </div>
        )}
      </div>
    );
  }

  if (product.isGroup) {
    return <span className="text-xs text-black">-</span>;
  }

  return (
    <PriceDisplay price={product.price} discountedPrice={product.discountedPrice} currency={product.currency} t={t} />
  );
});

PriceInfoCell.displayName = 'PriceInfoCell';
