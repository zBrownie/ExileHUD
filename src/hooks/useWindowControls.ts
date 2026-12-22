import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';

interface UseWindowControlsOptions {
  onViewModeChange: (mode: 'desktop' | 'overlay') => void;
  onError: (msg: string) => void;
  hideOutsideTauriMessage: string;
}

export function useWindowControls({
  onViewModeChange,
  onError,
  hideOutsideTauriMessage,
}: UseWindowControlsOptions) {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    (async () => {
      try {
        const win = getCurrentWindow();
        const max = await win.isMaximized();
        if (!cancelled) setIsMaximized(max);
        const fn = await win.onResized(async () => {
          const nextMax = await win.isMaximized();
          if (!cancelled) setIsMaximized(nextMax);
        });
        if (cancelled) {
          fn();
        } else {
          unlisten = fn;
        }
      } catch {
        // Ignore outside Tauri
      }
    })();
    return () => {
      cancelled = true;
      if (unlisten) unlisten();
    };
  }, []);

  async function handleSwitchMode(nextMode: 'desktop' | 'overlay') {
    onViewModeChange(nextMode);
    try {
      await invoke('set_window_mode', { mode: nextMode });
    } catch {
      // Allow previewing mode outside Tauri
    }
  }

  async function handleHideWindow() {
    try {
      await getCurrentWindow().hide();
    } catch {
      onError(hideOutsideTauriMessage);
    }
  }

  async function handleCloseWindow() {
    try {
      await getCurrentWindow().close();
    } catch {
      // Ignore in browser preview
    }
  }

  async function handleMinimizeWindow() {
    try {
      await getCurrentWindow().minimize();
    } catch {
      // Ignore in browser preview
    }
  }

  async function handleToggleMaximize() {
    try {
      const win = getCurrentWindow();
      await win.toggleMaximize();
      setIsMaximized(await win.isMaximized());
    } catch {
      setIsMaximized((prev) => !prev);
    }
  }

  return {
    isMaximized,
    handleSwitchMode,
    handleHideWindow,
    handleCloseWindow,
    handleMinimizeWindow,
    handleToggleMaximize,
  };
}
