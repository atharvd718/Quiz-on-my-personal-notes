import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  DisplayMode,
  getStoredDisplayMode,
  saveDisplayMode,
} from '../services/storageService';

export type { DisplayMode };

export interface DisplayModeOption {
  id: DisplayMode;
  label: string;
  description: string;
  swatchBg: string;
  swatchBorder: string;
  themeColor: string;
}

export const DISPLAY_MODE_OPTIONS: DisplayModeOption[] = [
  {
    id: 'light',
    label: 'Light Mode',
    description: 'Warm archival cream paper',
    swatchBg: '#F9F7F4',
    swatchBorder: '#1A1917',
    themeColor: '#F9F7F4',
  },
  {
    id: 'dark',
    label: 'Dark Mode',
    description: 'Warm obsidian charcoal, low glare',
    swatchBg: '#161513',
    swatchBorder: '#E06D53',
    themeColor: '#161513',
  },
  {
    id: 'eye',
    label: 'Eye Protection',
    description: 'Warm sepia parchment, softer contrast',
    swatchBg: '#EFE3C8',
    swatchBorder: '#B34B33',
    themeColor: '#EFE3C8',
  },
];

const THEME_COLOR_MAP: Record<DisplayMode, string> = {
  light: '#F9F7F4',
  dark: '#161513',
  eye: '#EFE3C8',
};

interface ThemeContextValue {
  displayMode: DisplayMode;
  setDisplayMode: (mode: DisplayMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function applyThemeToDocument(mode: DisplayMode) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', mode);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', THEME_COLOR_MAP[mode]);
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [displayMode, setDisplayModeState] = useState<DisplayMode>(() => getStoredDisplayMode());

  useEffect(() => {
    applyThemeToDocument(displayMode);
    saveDisplayMode(displayMode);
  }, [displayMode]);

  const setDisplayMode = useCallback((mode: DisplayMode) => {
    setDisplayModeState(mode);
  }, []);

  return (
    <ThemeContext.Provider value={{ displayMode, setDisplayMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
