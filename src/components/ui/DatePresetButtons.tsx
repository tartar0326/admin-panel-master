'use client';

import React from 'react';

interface DatePresetButtonsProps {
  onApply: (start: string, end: string) => void;
}

function toDateString(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function DatePresetButtons({ onApply }: DatePresetButtonsProps) {
  const today = new Date();

  const presets = [
    {
      label: '오늘',
      onClick: () => {
        const d = toDateString(today);
        onApply(d, d);
      },
    },
    {
      label: '7일',
      onClick: () => {
        const end = toDateString(today);
        const start = new Date(today);
        start.setDate(start.getDate() - 6);
        onApply(toDateString(start), end);
      },
    },
    {
      label: '30일',
      onClick: () => {
        const end = toDateString(today);
        const start = new Date(today);
        start.setDate(start.getDate() - 29);
        onApply(toDateString(start), end);
      },
    },
  ];

  return (
    <div className="flex gap-1 mt-1">
      {presets.map((p) => (
        <button
          key={p.label}
          type="button"
          onClick={p.onClick}
          className="px-2 py-1 text-xs border border-gray-300 rounded hover:bg-gray-50"
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
