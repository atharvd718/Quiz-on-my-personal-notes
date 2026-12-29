import React from 'react';
import { AlertTriangle, RotateCcw, Download } from 'lucide-react';
import { downloadTextFile, getRawSnapshotForEmergencyBackup } from '../services/storageService';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('Unhandled UI ErrorBoundary exception:', error, errorInfo);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleEmergencyDownload = (): void => {
    try {
      const rawJson = getRawSnapshotForEmergencyBackup();
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `quiz-on-notes-emergency-backup-${dateStr}.json`,
        rawJson,
        'application/json'
      );
    } catch (e) {
      console.error('Emergency backup download failed:', e);
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[var(--surface-card)] border-2 border-[var(--border-strong)] rounded-xl hard-shadow p-6 flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-[var(--accent-terracotta-light)] border border-[var(--accent-terracotta)] flex items-center justify-center text-[var(--accent-terracotta)] shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-terracotta)] font-bold">
                Recovery Mode
              </span>
              <h1 className="font-serif font-bold text-xl leading-tight mt-0.5">
                Something interrupted this view
              </h1>
            </div>
          </div>

          <p className="text-xs font-sans text-[var(--ink-muted)] leading-relaxed">
            Your stored decks, keeps, and session reports remain safely on this device. You can reload the app or download an emergency raw JSON backup before retrying.
          </p>

          {this.state.errorMessage && (
            <pre className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[11px] font-mono text-[var(--ink-muted)] whitespace-pre-wrap break-words max-h-28 overflow-y-auto">
              {this.state.errorMessage}
            </pre>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleEmergencyDownload}
              className="flex-1 py-2.5 px-3 bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--ink)] rounded-lg text-xs font-mono font-medium flex items-center justify-center gap-1.5 hard-shadow-sm touch-press"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Raw JSON Backup</span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 py-2.5 px-3 bg-[var(--ink)] text-[var(--on-accent)] rounded-lg text-xs font-mono font-bold flex items-center justify-center gap-1.5 hard-shadow touch-press"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reload</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
