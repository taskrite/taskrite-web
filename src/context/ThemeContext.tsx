import React, { createContext, useCallback, useContext, useMemo, useState, useLayoutEffect, useRef } from 'react';

interface ThemeContextType {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const stored = localStorage.getItem('theme');
    return stored === 'dark' ? 'dark' : 'light';
  });

  const firstApply = useRef(true);
  useLayoutEffect(() => {
    const root = document.documentElement;
    // Many surfaces animate colours (transition-all); switching the theme then shows a second of mixed
    // colours and fading headers. Turn transitions off for the switch itself, then back on after paint.
    const animate = !firstApply.current;
    firstApply.current = false;
    if (animate) root.classList.add('theme-switching');
    root.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('theme', theme);
    if (!animate) return;
    let second = 0;
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => root.classList.remove('theme-switching'));
    });
    return () => {
      window.cancelAnimationFrame(first);
      window.cancelAnimationFrame(second);
      root.classList.remove('theme-switching');
    };
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme(prev => (prev === 'light' ? 'dark' : 'light')), []);
  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
};

// Public auth components can also render in isolated previews/tests without an app shell.
export const useOptionalTheme = () => useContext(ThemeContext);
