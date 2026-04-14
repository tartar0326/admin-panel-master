'use client';

import React from 'react';

interface CoverImagesUploadProps {
  value: string[];
  onChange: (files: File[]) => Promise<void>;
  onDelete: (index: number) => Promise<void>;
  onReorder?: (newOrder: string[]) => void;
  uploading?: boolean;
  error?: string;
}

export function CoverImagesUpload({ value, onChange, onDelete, uploading, error }: CoverImagesUploadProps) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) onChange(files);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {value.map((url, i) => (
          <div key={url} className="relative w-28 h-28">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`Cover ${i}`} className="w-full h-full object-cover rounded-lg border" />
            <button
              type="button"
              onClick={() => onDelete(i)}
              className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs"
            >
              ✕
            </button>
          </div>
        ))}
        <label className="flex flex-col items-center justify-center w-28 h-28 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
          {uploading ? (
            <span className="text-xs text-gray-500">업로드 중...</span>
          ) : (
            <>
              <span className="text-2xl text-gray-400">+</span>
              <span className="text-xs text-gray-500 mt-1">추가</span>
            </>
          )}
          <input type="file" className="hidden" accept="image/*" multiple onChange={handleFileChange} disabled={uploading} />
        </label>
      </div>
      {error && <p className="text-red-500 text-xs">{error}</p>}
    </div>
  );
}
