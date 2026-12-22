import React from 'react';
import { withTranslation, WithTranslation } from 'react-i18next';
import { AlertTriangle, Copy, Download, FolderOpen, RotateCcw } from 'lucide-react';
import {
  captureFrontendError,
  exportDiagnostics,
  openLogsFolder,
  sanitizeLogText,
} from '../lib/observability';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  exportMessage: string | null;
}

class ErrorBoundaryInner extends React.Component<
  WithTranslation & { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: WithTranslation & { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      exportMessage: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: sanitizeLogText(error?.message || String(error)),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    captureFrontendError(error, 'react.ErrorBoundary', {
      componentStack: info.componentStack ?? undefined,
    });
  }

  handleExport = async () => {
    const { t } = this.props;
    try {
      const res = await exportDiagnostics();
      this.setState({
        exportMessage: t('observability.exportSuccess', {
          count: res.lineCount,
          path: res.path,
        }),
      });
    } catch (err) {
      this.setState({
        exportMessage: err instanceof Error ? err.message : String(err),
      });
    }
  };

  handleCopyError = async () => {
    try {
      await navigator.clipboard.writeText(this.state.errorMessage);
    } catch {
      // ignore clipboard errors
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { t } = this.props;

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: '#111318',
          color: '#e6e8ec',
          fontFamily: 'Inter, system-ui, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '540px',
            width: '100%',
            background: '#181b22',
            border: '1px solid #2a303c',
            borderRadius: '10px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#f87171' }}>
            <AlertTriangle size={20} />
            <strong style={{ fontSize: '16px' }}>{t('observability.crashTitle')}</strong>
          </div>

          <p style={{ margin: 0, fontSize: '13px', color: '#a5adbb', lineHeight: 1.5 }}>
            {t('observability.crashSubtitle')}
          </p>

          <pre
            style={{
              margin: 0,
              padding: '10px 12px',
              background: '#0f1116',
              border: '1px solid #232834',
              borderRadius: '6px',
              fontSize: '12px',
              fontFamily: '"JetBrains Mono", monospace',
              color: '#fca5a5',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              maxHeight: '140px',
              overflow: 'auto',
            }}
          >
            {this.state.errorMessage}
          </pre>

          {this.state.exportMessage && (
            <div style={{ fontSize: '12px', color: '#93c5fd', wordBreak: 'break-all' }}>
              {this.state.exportMessage}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button className="btn btn-primary" onClick={() => window.location.reload()}>
              <RotateCcw size={14} /> {t('observability.reloadApp')}
            </button>
            <button className="btn btn-secondary" onClick={this.handleExport}>
              <Download size={14} /> {t('observability.exportDiagnostics')}
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => openLogsFolder().catch(() => {})}
            >
              <FolderOpen size={14} /> {t('observability.openLogsFolder')}
            </button>
            <button className="btn btn-secondary" onClick={this.handleCopyError}>
              <Copy size={14} /> {t('observability.copyError')}
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export const ErrorBoundary = withTranslation()(ErrorBoundaryInner);
