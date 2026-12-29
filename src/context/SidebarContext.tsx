import React from 'react';

interface SidebarContextType {
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
}

const SidebarContext = React.createContext<SidebarContextType | undefined>(undefined);

export const SidebarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isCollapsed, setCollapsed] = React.useState(() => {
    try {
      return window.localStorage.getItem('taskrite:sidebar-collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const setIsCollapsed = React.useCallback((collapsed: boolean) => {
    setCollapsed(collapsed);
    try {
      window.localStorage.setItem('taskrite:sidebar-collapsed', String(collapsed));
    } catch {
      /* non-critical; safe to ignore */
    }
  }, []);

  const value = React.useMemo(() => ({ isCollapsed, setIsCollapsed }), [isCollapsed, setIsCollapsed]);

  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
};

export const useSidebarCollapse = () => {
  const context = React.useContext(SidebarContext);
  if (!context) {
    throw new Error('useSidebarCollapse must be used within SidebarProvider');
  }
  return context;
};
