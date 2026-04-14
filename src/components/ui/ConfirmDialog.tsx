'use client';

import React from 'react';

interface ConfirmDialogProps {
  isOpen: boolean;
  type?: 'confirm' | 'info' | 'warning';
  message: string;
  handleOk: () => void;
  handleCancel?: () => void;
  confirmText?: string;
  cancelText?: string;
}

function DialogInfo({ isOpen, type = 'confirm', message, handleOk, handleCancel, confirmText = '확인', cancelText = '취소' }: ConfirmDialogProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-xl p-6 max-w-sm w-full mx-4">
        <p className="text-gray-800 text-sm mb-6 whitespace-pre-wrap">{message}</p>
        <div className="flex justify-end gap-2">
          {type === 'confirm' && handleCancel && (
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            onClick={handleOk}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export default DialogInfo;
