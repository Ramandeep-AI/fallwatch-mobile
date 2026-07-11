import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { ServerConfig } from './types';

const STORE_KEY = 'fallwatch.server';

// SecureStore has no web implementation; localStorage is acceptable there
// because the web build is a development surface only.
const isWeb = Platform.OS === 'web';

async function read(): Promise<string | null> {
  if (isWeb) {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(STORE_KEY);
  }
  return SecureStore.getItemAsync(STORE_KEY);
}

async function write(value: string): Promise<void> {
  if (isWeb) {
    localStorage.setItem(STORE_KEY, value);
    return;
  }
  await SecureStore.setItemAsync(STORE_KEY, value);
}

async function remove(): Promise<void> {
  if (isWeb) {
    localStorage.removeItem(STORE_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(STORE_KEY);
}

export async function loadServerConfig(): Promise<ServerConfig | null> {
  try {
    const raw = await read();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ServerConfig;
    return typeof parsed.url === 'string' && parsed.url.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveServerConfig(config: ServerConfig): Promise<void> {
  await write(JSON.stringify(config));
}

export async function clearServerConfig(): Promise<void> {
  await remove();
}
