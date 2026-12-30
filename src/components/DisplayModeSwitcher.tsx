import React, { useState, useRef, useEffect } from 'react';
import { Shield, Sun, Moon, Check } from 'lucide-react';
import {
  DISPLAY_MODES,
  DISPLAY_MODE_LABELS,
  DisplayMode,
} from '../utils/displayMode';

interface DisplayModeSwitcherProps {
  mode: DisplayMode;
  onChangeMode: (mode: DisplayMode) => void;
}

const MODE_ICONS: Record<DisplayMode, React.FC<{ className?: string }>> = {
  'eye-protection': Shield,
  light: Sun,
  dark: Moon,
};

export const DisplayModeSwitcher: React.FC<DisplayModeSwitcherProps> = ({
  mode,
  onChangeMode,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const ActiveIcon = MODE_ICONS[mode];
  const activeMeta = DISPLAY_MODE_LABELS[mode];

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (nextMode: DisplayMode) => {
    onChangeMode(nextMode);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`Display mode: ${activeMeta.label}. Switch display mode`}
        title={`Display Mode: ${activeMeta.label}`}
        className="w-12 h-12 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] flex items-center justify-center hard-shadow-sm touch-press transition-colors"
      >
        <ActiveIcon className="w-5 h-5" />
      </button>

      {isOpen && (
        <div
          role="radiogroup"
          aria-label="Choose display mode"
          className="absolute right-0 mt-2 w-60 rounded-xl bg-[var(--bg-surface)] border-2 border-[var(--border-strong)] hard-shadow p-1.5 z-[60] flex flex-col gap-1"
        >
          <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-bold">
            Display Mode
          </div>
          {DISPLAY_MODES.map((itemMode) => {
            const Icon = MODE_ICONS[itemMode];
            const meta = DISPLAY_MODE_LABELS[itemMode];
            const selected = mode === itemMode;

            return (
              <button
                key={itemMode}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => handleSelect(itemMode)}
                className={`w-full min-h-[44px] px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-left transition-colors border ${
                  selected
                    ? 'bg-[var(--bg-elevated)] border-[var(--border-strong)] text-[var(--text-primary)]'
                    : 'bg-transparent border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-md flex items-center justify-center border shrink-0 ${
                    selected
                      ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-base)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-xs font-mono font-bold text-[var(--text-primary)] leading-tight">
                    {meta.label}
                  </span>
                  <span className="block text-[10px] font-sans text-[var(--text-muted)] truncate">
                    {meta.description}
                  </span>
                </span>
                {selected && (
                  <Check className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
