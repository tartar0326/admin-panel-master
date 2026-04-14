import { Product } from '@/app/feature/products/hooks/useProductList';
import { memo } from 'react';
import { useSafeTranslation } from '@/hooks/useSafeTranslation';

type Props = {
  selectedProducts: Product[];
  actualSelectedCount: number;
  handleDeleteClick: () => void;
  handleDisplayStatusChange: (isActive: boolean) => void;
  handleSoldOutStatusChange: (isSoldOut: boolean) => void;
  handleExcelDownload: () => void;
  handleMigrateImages: () => void;
  handleBulkRetranslate?: () => void;
  isBulkRetranslating?: boolean;
  selectedCountry?: 'korea' | 'vietnam';
  handleInspectImages?: () => void;
  isInspecting?: boolean;
  handleInspectOptions?: () => void;
  isInspectingOptions?: boolean;
};

const btnCls =
  'inline-flex items-center gap-1.5 h-9 px-[14px] rounded-lg text-sm font-medium text-white whitespace-nowrap transition-all disabled:cursor-not-allowed hover:brightness-[0.95]';

const DISABLED_BG = '#CBD5E1';
const DISABLED_TEXT = '#94A3B8';

export const ProductsAction = memo(
  ({
    selectedProducts,
    actualSelectedCount,
    handleDeleteClick,
    handleDisplayStatusChange,
    handleSoldOutStatusChange,
    handleExcelDownload,
    handleMigrateImages,
    handleBulkRetranslate,
    isBulkRetranslating,
    selectedCountry,
    handleInspectImages,
    isInspecting,
    handleInspectOptions,
    isInspectingOptions,
  }: Props) => {
    const { t } = useSafeTranslation(['common', 'categories', 'products']);

    const hasSelection = selectedProducts.length > 0;

    const bg = (color: string, disabled: boolean) =>
      disabled ? { backgroundColor: DISABLED_BG, color: DISABLED_TEXT } : { backgroundColor: color };

    return (
      <div className="responsive-content">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
            {t('list.selectedItems', { count: actualSelectedCount, ns: 'products' })}
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* 상태 변경 그룹 */}
            <button
              onClick={() => handleDisplayStatusChange(true)}
              disabled={!hasSelection}
              className={btnCls}
              style={bg('#22C55E', !hasSelection)}
            >
              ✓ {t('list.actions.display', { ns: 'products' })}
            </button>
            <button
              onClick={() => handleDisplayStatusChange(false)}
              disabled={!hasSelection}
              className={btnCls}
              style={bg('#94A3B8', !hasSelection)}
            >
              {t('list.actions.hide', { ns: 'products' })}
            </button>
            <button
              onClick={() => handleSoldOutStatusChange(true)}
              disabled={!hasSelection}
              className={btnCls}
              style={bg('#F59E0B', !hasSelection)}
            >
              ⚠ {t('list.actions.soldOut', { ns: 'products' })}
            </button>
            <button
              onClick={() => handleSoldOutStatusChange(false)}
              disabled={!hasSelection}
              className={btnCls}
              style={bg('#3B82F6', !hasSelection)}
            >
              {t('list.actions.onSale', { ns: 'products' })}
            </button>

            <span className="hidden sm:block w-px h-5 bg-gray-300 mx-1" />

            {/* 작업 그룹 */}
            <button
              onClick={handleExcelDownload}
              disabled={!hasSelection}
              className={btnCls}
              style={bg('#21A366', !hasSelection)}
            >
              ⬇ {t('list.actions.excelDownload', { ns: 'products' })}
            </button>
            {process.env.NODE_ENV === 'development' && selectedCountry === 'vietnam' && handleBulkRetranslate && (
              <button
                onClick={handleBulkRetranslate}
                disabled={!hasSelection || isBulkRetranslating}
                className={btnCls}
                style={bg('#6366F1', !hasSelection || !!isBulkRetranslating)}
              >
                {isBulkRetranslating
                  ? t('list.actions.retranslating', { ns: 'products' })
                  : t('list.actions.bulkRetranslate', { ns: 'products' })}
              </button>
            )}
            <button
              onClick={handleInspectImages}
              disabled={isInspecting}
              className={btnCls}
              style={bg('#0EA5E9', !!isInspecting)}
            >
              {isInspecting ? '🔍 검사 중...' : '🔍 상세 이미지 검사'}
            </button>
            <button
              onClick={handleInspectOptions}
              disabled={isInspectingOptions}
              className={btnCls}
              style={bg('#8B5CF6', !!isInspectingOptions)}
            >
              {isInspectingOptions ? '🌐 체크 중...' : '🌐 옵션 번역 체크'}
            </button>
            {process.env.NODE_ENV === 'development' && (
              <button
                onClick={handleMigrateImages}
                disabled={!hasSelection}
                className={btnCls}
                style={bg('#8B5CF6', !hasSelection)}
              >
                ↻ 렌더링 갱신
              </button>
            )}

            {/* 위험 그룹 */}
            <button
              onClick={handleDeleteClick}
              disabled={!hasSelection}
              className={`${btnCls} ml-3`}
              style={bg('#EF4444', !hasSelection)}
            >
              🗑 {t('list.actions.delete', { ns: 'products' })}
            </button>
          </div>
        </div>
      </div>
    );
  }
);

ProductsAction.displayName = 'ProductsAction';
