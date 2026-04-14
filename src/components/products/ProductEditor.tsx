'use client';

import React, { useEffect, useRef } from 'react';

interface ProductEditorProps {
  content: string;
  onChange: (content: string) => void;
  placeholder?: string;
  onUploadStateChange?: (uploading: boolean) => void;
}

/**
 * Simple HTML textarea editor.
 * Supports direct HTML editing. Rich text editing requires Tiptap (not installed).
 */
export const ProductEditor: React.FC<ProductEditorProps> = ({
  content,
  onChange,
  placeholder = '상품 상세 설명을 입력하세요',
  onUploadStateChange: _onUploadStateChange,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 400)}px`;
  }, [content]);

  return (
    <div className="border border-gray-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-transparent">
      {/* Simple toolbar hint */}
      <div className="bg-gray-50 border-b border-gray-200 px-3 py-2 flex items-center gap-1">
        <span className="text-xs text-gray-500">HTML 직접 입력 모드</span>
      </div>
      <textarea
        ref={textareaRef}
        value={content || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-4 py-3 text-sm text-gray-800 focus:outline-none resize-none font-mono"
        style={{ minHeight: '400px' }}
      />
    </div>
  );
};
