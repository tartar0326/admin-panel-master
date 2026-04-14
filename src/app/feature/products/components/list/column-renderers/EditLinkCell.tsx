import { memo } from 'react';
import Link from 'next/link';
import { Product } from '@/app/feature/products/hooks/useProductList';
import { ExpandedRowWrapper } from './ExpandedRowWrapper';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';

type EditLinkCellProps = {
  product: Product;
  isExpanded: boolean;
};

export const EditLinkCell = memo(({ product, isExpanded }: EditLinkCellProps) => {
  const { t } = useSafeTranslation('products');

  if (isExpanded) {
    const originalId = (product as Product & { originalId?: string }).originalId || product.id;
    return (
      <ExpandedRowWrapper>
        <Link className="text-blue-600 hover:text-blue-700 text-sm font-medium" href={`/products/edit/${originalId}`}>
          {t('buttons.edit')}
        </Link>
      </ExpandedRowWrapper>
    );
  }

  if (product.isGroup) {
    return null;
  }

  return (
    <Link className="text-blue-600 hover:text-blue-700 text-sm font-medium" href={`/products/edit/${product.id}`}>
      {t('buttons.edit')}
    </Link>
  );
});

EditLinkCell.displayName = 'EditLinkCell';
