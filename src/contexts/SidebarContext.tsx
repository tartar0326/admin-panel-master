'use client';

import React, { createContext, useContext, useState } from 'react';

interface SidebarContextValue {
  isNavigationLocked: boolean;
  setNavigationLocked: (locked: boolean) => void;
  isSidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
}

const SidebarContext = createContext<SidebarContextValue | null>(null);

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [isNavigationLocked, setNavigationLocked] = useState(false);
  const [isSidebarOpen, setSidebarOpen] = useState(true);

  return (
    <SidebarContext.Provider
      value={{ isNavigationLocked, setNavigationLocked, isSidebarOpen, setSidebarOpen }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar(): SidebarContextValue {
  const ctx = useContext(SidebarContext);
  if (!ctx) throw new Error('useSidebar must be used within SidebarProvider');
  return ctx;
}
