export type DisplayMode = 'eye-protection' | 'light' | 'dark';

export const DISPLAY_MODE_STORAGE_KEY = 'site-display-mode';
export const DEFAULT_DISPLAY_MODE: DisplayMode = 'eye-protection';

export const DISPLAY_MODES: readonly DisplayMode[] = [
  'eye-protection',
  'light',
  'dark',
] as const;

export const THEME_META_COLORS: Record<DisplayMode, string> = {
  'eye-protection': '#F5F0E6',
  light: '#F7F6F2',
  dark: '#161514',
};

export const DISPLAY_MODE_LABELS: Record<DisplayMode, { label: string; description: string }> = {
  'eye-protection': {
    label: 'Eye Protection',
    description: 'Warm archival paper (default)',
  },
  light: {
    label: 'Light',
    description: 'Crisp neutral paper',
  },
  dark: {
    label: 'Dark',
    description: 'Low-glare charcoal slate',
  },
};

export function isDisplayMode(value: unknown): value is DisplayMode {
  return value === 'eye-protection' || value === 'light' || value === 'dark';
}

export function parseDisplayMode(raw: unknown): DisplayMode {
  return isDisplayMode(raw) ? raw : DEFAULT_DISPLAY_MODE;
}

export function getStoredDisplayMode(): DisplayMode {
  try {
    if (typeof localStorage === 'undefined') {
      return DEFAULT_DISPLAY_MODE;
    }
    return parseDisplayMode(localStorage.getItem(DISPLAY_MODE_STORAGE_KEY));
  } catch {
    return DEFAULT_DISPLAY_MODE;
  }
}

export function saveDisplayMode(mode: DisplayMode): boolean {
  try {
    if (typeof localStorage === 'undefined') {
      return false;
    }
    localStorage.setItem(DISPLAY_MODE_STORAGE_KEY, mode);
    return true;
  } catch {
    return false;
  }
}

export function applyDisplayMode(mode: DisplayMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', mode);
  root.style.colorScheme = mode === 'dark' ? 'dark' : 'light';

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', THEME_META_COLORS[mode]);
  }
}
