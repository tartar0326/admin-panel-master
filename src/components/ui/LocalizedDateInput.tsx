'use client';

import React from 'react';

interface LocalizedDateInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  // Extends standard input props; locale-aware formatting can be added later
}

export function LocalizedDateInput(props: LocalizedDateInputProps) {
  return <input type="date" {...props} />;
}
