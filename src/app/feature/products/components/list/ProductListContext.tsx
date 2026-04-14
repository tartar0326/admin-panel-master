import { createContext, useContext } from 'react';

export interface ProductListContextType {
  expandedGroups: Set<string>;
  toggleGroup: (groupId: string) => void;
}

export const ProductListContext = createContext<ProductListContextType | null>(null);

export const useProductListContext = () => {
  const context = useContext(ProductListContext);
  if (!context) {
    throw new Error('useProductListContext must be used within a ProductListProvider');
  }
  return context;
};
