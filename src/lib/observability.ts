import * as Sentry from '@sentry/react';
import { invoke } from '@tauri-apps/api/core';

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

export interface DiagnosticsExportResult {
  path: string;
  content: string;
  lineCount: number;
}

export interface TelemetryStatus {
  enabled: boolean;
  sentryConfigured: boolean;
  logDir: string;
}

const TELEMETRY_STORAGE_KEY = 'exilehud_telemetry_enabled';
let initialized = false;
let sentryActive = false;

export function sanitizeLogText(input: string): string {
  return input
    .replace(/([\\/])users([\\/])[^\\/\s]+/gi, '$1Users$2<USER>')
    .replace(/bearer\s+[^\s"']+/gi, 'Bearer <REDACTED>')
    .replace(/(access_token|refresh_token|code_verifier|apikey)=([^&\s"']+)/gi, '$1=<REDACTED>')
    .replace(/(^|[?&\s])code=([^&\s"']+)/gi, '$1code=<REDACTED>');
}

export function isTelemetryOptIn(): boolean {
  try {
    return localStorage.getItem(TELEMETRY_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export async function setTelemetryOptIn(enabled: boolean): Promise<boolean> {
  try {
    localStorage.setItem(TELEMETRY_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
  try {
    return await invoke<boolean>('set_telemetry_enabled', { enabled });
  } catch {
    return enabled;
  }
}

export async function getTelemetryStatus(): Promise<TelemetryStatus> {
  try {
    const status = await invoke<TelemetryStatus>('get_telemetry_status');
    try {
      localStorage.setItem(TELEMETRY_STORAGE_KEY, status.enabled ? 'true' : 'false');
    } catch {
      // ignore
    }
    return status;
  } catch {
    return {
      enabled: isTelemetryOptIn(),
      sentryConfigured: isFrontendSentryConfigured(),
      logDir: '',
    };
  }
}

export function isFrontendSentryConfigured(): boolean {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  return typeof dsn === 'string' && dsn.trim().length > 0;
}

export function logEvent(level: LogLevel, source: string, message: string): void {
  const sanitized = sanitizeLogText(message);
  invoke('write_log', { level, source, message: sanitized }).catch(() => {
    // Ignore when running outside Tauri (e.g., pure Vite dev or unit tests)
  });
}

export function trackUsage(eventName: string): void {
  if (!isTelemetryOptIn()) return;
  invoke('track_usage', { eventName }).catch(() => {
    // Ignore when running outside Tauri (e.g., pure Vite dev or unit tests)
  });
}

export function captureFrontendError(
  error: unknown,
  source = 'frontend',
  extra?: Record<string, unknown>,
): void {
  const msg =
    error instanceof Error
      ? `${error.name}: ${error.message}${error.stack ? `\n${error.stack}` : ''}`
      : String(error);

  logEvent('ERROR', source, msg);

  if (sentryActive && isTelemetryOptIn()) {
    Sentry.withScope((scope) => {
      scope.setTag('source', source);
      if (extra) {
        scope.setExtras(extra);
      }
      if (error instanceof Error) {
        Sentry.captureException(error);
      } else {
        Sentry.captureMessage(sanitizeLogText(String(error)), 'error');
      }
    });
  }
}

export async function exportDiagnostics(): Promise<DiagnosticsExportResult> {
  return invoke<DiagnosticsExportResult>('export_diagnostics');
}

export async function openLogsFolder(): Promise<void> {
  await invoke('open_logs_folder');
}

export function initFrontendObservability(): void {
  if (initialized) return;
  initialized = true;

  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (typeof dsn === 'string' && dsn.trim().length > 0) {
    Sentry.init({
      dsn: dsn.trim(),
      release: import.meta.env.VITE_SENTRY_RELEASE || undefined,
      environment: import.meta.env.MODE,
      integrations: [Sentry.browserTracingIntegration()],
      tracesSampleRate: import.meta.env.DEV ? 1.0 : 0.1,
      beforeSend(event) {
        if (!isTelemetryOptIn()) {
          return null;
        }
        if (event.message) {
          event.message = sanitizeLogText(event.message);
        }
        if (event.exception?.values) {
          for (const exc of event.exception.values) {
            if (exc.value) {
              exc.value = sanitizeLogText(exc.value);
            }
          }
        }
        return event;
      },
    });
    sentryActive = true;
  }

  // Sync backend telemetry preference with frontend localStorage
  getTelemetryStatus().catch(() => {});

  window.addEventListener('error', (event) => {
    const err = event.error ?? new Error(event.message || 'Unhandled window error');
    captureFrontendError(err, 'window.onerror', {
      filename: event.filename ? sanitizeLogText(event.filename) : undefined,
      lineno: event.lineno,
      colno: event.colno,
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    captureFrontendError(event.reason ?? 'Unhandled promise rejection', 'window.unhandledrejection');
  });
}
