import { memo, ReactNode } from 'react';

type ExpandedRowWrapperProps = {
  children: ReactNode;
};

export const ExpandedRowWrapper = memo(({ children }: ExpandedRowWrapperProps) => {
  return (
    <div className="flex items-center pl-8 relative">
      {/* 연결선 */}
      <div className="absolute left-0 top-0 bottom-0 w-px bg-gray-300"></div>
      <div className="absolute left-0 top-1/2 w-2 h-px bg-gray-300"></div>
      <div className="ml-2">{children}</div>
    </div>
  );
});

ExpandedRowWrapper.displayName = 'ExpandedRowWrapper';
