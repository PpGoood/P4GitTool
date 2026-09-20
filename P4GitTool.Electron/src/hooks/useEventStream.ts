import { useEffect } from 'react';
import { api, AppEvent } from '../api/client';
import { useAppStore } from '../store/appStore';

/**
 * Subscribe to /api/events. The subscription is async because the API port
 * can come from the Electron preload bridge, so keep a disposed guard while
 * it resolves.
 */
export function useEventStream(): void {
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let disposed = false;

    api.subscribeEvents(
      (e: AppEvent) => {
        const store = useAppStore.getState();

        switch (e.type) {
          case 'log':
            store.appendLog(e.line);
            break;

          case 'files-changed':
            if (e.stream) store.refreshWorkspace(e.stream);
            break;

          case 'op-done':
            if (e.stream) store.refreshWorkspace(e.stream);
            break;
        }
      },
      (reason) => {
        useAppStore.getState().appendLog(`[WARN] ${reason}`);
      },
    ).then((fn) => {
      if (disposed) {
        fn();
      } else {
        unsub = fn;
      }
    });

    return () => {
      disposed = true;
      unsub?.();
    };
  }, []);
}
