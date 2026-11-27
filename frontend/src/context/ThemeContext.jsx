import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

const THEME_STORAGE_KEY = 'gbu_theme';
const ThemeContext = createContext(null);

function getSystemPrefersDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyThemeToDocument(mode) {
  if (typeof document === 'undefined') return 'light';
  const resolved = mode === 'system' ? (getSystemPrefersDark() ? 'amoled' : 'light') : mode;
  const root = document.documentElement;
  if (resolved === 'amoled') {
    root.classList.add('dark', 'amoled');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark', 'amoled');
    root.style.colorScheme = 'light';
  }
  return resolved;
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'amoled' || saved === 'system') {
        return saved;
      }
      if (saved === 'dark') return 'amoled';
    } catch {
      // Ignore storage access errors
    }
    return 'light';
  });

  const [resolvedTheme, setResolvedTheme] = useState(() => applyThemeToDocument(theme));

  const setTheme = useCallback((nextTheme) => {
    const valid = nextTheme === 'light' || nextTheme === 'amoled' || nextTheme === 'system' ? nextTheme : 'light';
    setThemeState(valid);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, valid);
    } catch {
      // Ignore storage write errors
    }
    setResolvedTheme(applyThemeToDocument(valid));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setTheme(resolvedTheme === 'amoled' ? 'light' : 'amoled');
  }, [resolvedTheme, setTheme]);

  useEffect(() => {
    setResolvedTheme(applyThemeToDocument(theme));
    if (theme !== 'system' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => setResolvedTheme(applyThemeToDocument('system'));
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, [theme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        isDark: resolvedTheme === 'amoled',
        setTheme,
        toggleDarkMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: 'light',
      resolvedTheme: 'light',
      isDark: false,
      setTheme: () => {},
      toggleDarkMode: () => {},
    };
  }
  return ctx;
}

