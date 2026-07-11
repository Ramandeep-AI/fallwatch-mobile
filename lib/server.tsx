import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { FallWatchClient } from './api';
import { clearServerConfig, loadServerConfig, saveServerConfig } from './storage';
import type { ServerConfig } from './types';

interface ServerContextValue {
  /** Saved server details, or null when the device is not paired. */
  config: ServerConfig | null;
  /** False until the stored config has been loaded from the keychain. */
  ready: boolean;
  client: FallWatchClient | null;
  pair: (config: ServerConfig) => Promise<void>;
  unpair: () => Promise<void>;
}

const ServerContext = createContext<ServerContextValue | null>(null);

export function ServerProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ServerConfig | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadServerConfig()
      .then((stored) => {
        if (!cancelled) setConfig(stored);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<ServerContextValue>(
    () => ({
      config,
      ready,
      client: config ? new FallWatchClient(config) : null,
      pair: async (next: ServerConfig) => {
        await saveServerConfig(next);
        setConfig(next);
      },
      unpair: async () => {
        await clearServerConfig();
        setConfig(null);
      },
    }),
    [config, ready],
  );

  return <ServerContext.Provider value={value}>{children}</ServerContext.Provider>;
}

export function useServer(): ServerContextValue {
  const ctx = useContext(ServerContext);
  if (!ctx) {
    throw new Error('useServer must be used inside ServerProvider');
  }
  return ctx;
}
