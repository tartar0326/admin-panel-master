import { memo } from 'react';
import Image from 'next/image';
import { ImageIcon } from 'lucide-react';
import { Product } from '@/app/feature/products/hooks/useProductList';
import { ExpandedRowWrapper } from './ExpandedRowWrapper';

type ProductImageCellProps = {
  product: Product;
  isExpanded: boolean;
};

export const ProductImageCell = memo(({ product, isExpanded }: ProductImageCellProps) => {
  const renderImage = () => {
    if (!product.image) {
      return (
        <div className="w-full h-full bg-gray-100 flex items-center justify-center">
          <ImageIcon className="w-6 h-6 text-gray-300" />
        </div>
      );
    }
    return <Image src={product.image} alt={product.name} fill className="object-cover" sizes="64px" />;
  };

  if (isExpanded) {
    return (
      <ExpandedRowWrapper>
        <div className="relative w-16 h-20">{renderImage()}</div>
      </ExpandedRowWrapper>
    );
  }

  return <div className="relative w-16 h-20 mx-auto">{renderImage()}</div>;
});

ProductImageCell.displayName = 'ProductImageCell';
