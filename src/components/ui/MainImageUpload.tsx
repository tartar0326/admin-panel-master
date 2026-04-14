'use client';

import React from 'react';

interface MainImageUploadProps {
  value: string;
  onChange: (file: File) => Promise<void>;
  onDelete: () => Promise<void>;
  uploading?: boolean;
  error?: string;
}

export function MainImageUpload({ value, onChange, onDelete, uploading, error }: MainImageUploadProps) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onChange(file);
  };

  return (
    <div className="space-y-2">
      {value ? (
        <div className="relative w-40 h-40">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="Main" className="w-full h-full object-cover rounded-lg border" />
          <button
            type="button"
            onClick={onDelete}
            className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs"
          >
            ✕
          </button>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center w-40 h-40 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50">
          {uploading ? (
            <span className="text-sm text-gray-500">업로드 중...</span>
          ) : (
            <>
              <span className="text-2xl text-gray-400">+</span>
              <span className="text-xs text-gray-500 mt-1">이미지 업로드</span>
            </>
          )}
          <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} disabled={uploading} />
        </label>
      )}
      {error && <p className="text-red-500 text-xs">{error}</p>}
    </div>
  );
}
