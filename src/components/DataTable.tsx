'use client';

import React, { useCallback, useEffect, useState } from 'react';

export interface PaginationProps {
  total: number;
  currentPage: number;
  rowsPerPage?: number;
  onPageChange: (p: PaginationProps) => void;
}

interface Column<T> {
  header: string;
  width?: number;
  align?: 'left' | 'center' | 'right';
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T extends { id: string }> {
  dataSource: T[];
  columns: Column<T>[];
  loading?: boolean;
  enableSelection?: boolean;
  rowHeight?: 'small' | 'medium' | 'large';
  pagination?: PaginationProps;
  onSelectionChange?: (rows: T[]) => void;
  selectedRows?: T[];
  clearSelection?: boolean;
  getRowClassName?: (row: T) => string;
}

const ROW_HEIGHT_CLASS = {
  small: 'py-2',
  medium: 'py-3',
  large: 'py-4',
};

function DataTableComponent<T extends { id: string }>({
  dataSource,
  columns,
  loading = false,
  enableSelection = false,
  rowHeight = 'medium',
  pagination,
  onSelectionChange,
  selectedRows = [],
  clearSelection = false,
  getRowClassName,
}: DataTableProps<T>) {
  const [selected, setSelected] = useState<Set<string>>(new Set(selectedRows.map((r) => r.id)));

  // Sync external selectedRows
  useEffect(() => {
    setSelected(new Set(selectedRows.map((r) => r.id)));
  }, [selectedRows]);

  // Clear selection
  useEffect(() => {
    if (clearSelection) {
      setSelected(new Set());
    }
  }, [clearSelection]);

  const toggleRow = useCallback(
    (row: T, checked: boolean) => {
      setSelected((prev) => {
        const next = new Set(prev);
        if (checked) {
          next.add(row.id);
        } else {
          next.delete(row.id);
        }
        const selectedRows = dataSource.filter((r) => next.has(r.id));
        onSelectionChange?.(selectedRows);
        return next;
      });
    },
    [dataSource, onSelectionChange]
  );

  const toggleAll = useCallback(
    (checked: boolean) => {
      if (checked) {
        const all = new Set(dataSource.map((r) => r.id));
        setSelected(all);
        onSelectionChange?.(dataSource);
      } else {
        setSelected(new Set());
        onSelectionChange?.([]);
      }
    },
    [dataSource, onSelectionChange]
  );

  const allSelected = dataSource.length > 0 && dataSource.every((r) => selected.has(r.id));
  const someSelected = !allSelected && dataSource.some((r) => selected.has(r.id));

  const paddingClass = ROW_HEIGHT_CLASS[rowHeight];

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="p-8 flex justify-center items-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          <span className="ml-3 text-sm text-gray-500">불러오는 중...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              {enableSelection && (
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someSelected;
                    }}
                    onChange={(e) => toggleAll(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded border-gray-300"
                  />
                </th>
              )}
              {columns.map((col, i) => (
                <th
                  key={i}
                  style={{ width: col.width ? `${col.width}px` : undefined }}
                  className={`px-4 py-3 font-medium text-gray-600 whitespace-nowrap ${
                    col.align === 'left'
                      ? 'text-left'
                      : col.align === 'right'
                      ? 'text-right'
                      : 'text-center'
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dataSource.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (enableSelection ? 1 : 0)}
                  className="px-4 py-12 text-center text-gray-400"
                >
                  데이터가 없습니다.
                </td>
              </tr>
            ) : (
              dataSource.map((row) => {
                const isSelected = selected.has(row.id);
                const customClass = getRowClassName ? getRowClassName(row) : '';
                return (
                  <tr
                    key={row.id}
                    className={`border-b border-gray-100 hover:bg-gray-50 transition-colors ${
                      isSelected ? 'bg-blue-50' : ''
                    } ${customClass}`}
                  >
                    {enableSelection && (
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => toggleRow(row, e.target.checked)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-4 h-4 text-blue-600 rounded border-gray-300"
                        />
                      </td>
                    )}
                    {columns.map((col, i) => (
                      <td
                        key={i}
                        className={`px-4 ${paddingClass} ${
                          col.align === 'left'
                            ? 'text-left'
                            : col.align === 'right'
                            ? 'text-right'
                            : 'text-center'
                        }`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pagination && pagination.total > 0 && (
        <Pagination {...pagination} />
      )}
    </div>
  );
}

const Pagination: React.FC<PaginationProps> = ({ total, currentPage, rowsPerPage = 10, onPageChange }) => {
  const totalPages = Math.ceil(total / rowsPerPage);
  if (totalPages <= 1) return null;

  const pages: number[] = [];
  const delta = 2;
  for (let i = Math.max(1, currentPage - delta); i <= Math.min(totalPages, currentPage + delta); i++) {
    pages.push(i);
  }

  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200">
      <p className="text-sm text-gray-500">
        총 <span className="font-medium">{total.toLocaleString()}</span>개
      </p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange({ total, currentPage: 1, rowsPerPage, onPageChange })}
          disabled={currentPage === 1}
          className="px-2 py-1 text-sm text-gray-600 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {'«'}
        </button>
        <button
          onClick={() => onPageChange({ total, currentPage: currentPage - 1, rowsPerPage, onPageChange })}
          disabled={currentPage === 1}
          className="px-2 py-1 text-sm text-gray-600 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {'‹'}
        </button>
        {pages[0] > 1 && <span className="px-2 py-1 text-sm text-gray-400">…</span>}
        {pages.map((p) => (
          <button
            key={p}
            onClick={() => onPageChange({ total, currentPage: p, rowsPerPage, onPageChange })}
            className={`px-3 py-1 text-sm rounded ${
              p === currentPage
                ? 'bg-blue-600 text-white font-medium'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            {p}
          </button>
        ))}
        {pages[pages.length - 1] < totalPages && (
          <span className="px-2 py-1 text-sm text-gray-400">…</span>
        )}
        <button
          onClick={() => onPageChange({ total, currentPage: currentPage + 1, rowsPerPage, onPageChange })}
          disabled={currentPage === totalPages}
          className="px-2 py-1 text-sm text-gray-600 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {'›'}
        </button>
        <button
          onClick={() => onPageChange({ total, currentPage: totalPages, rowsPerPage, onPageChange })}
          disabled={currentPage === totalPages}
          className="px-2 py-1 text-sm text-gray-600 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {'»'}
        </button>
      </div>
    </div>
  );
};

// Provide both default and named export for compatibility
const DataTable = DataTableComponent as <T extends { id: string }>(
  props: DataTableProps<T>
) => React.ReactElement;

export default DataTable;
