import { useEffect, useState } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

// Static rendering can't know the visitor's scheme, so the server pass renders
// light; after hydration the real scheme takes over (RN-web tracks the
// prefers-color-scheme media query live).
export function useColorScheme(): 'light' | 'dark' {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const scheme = useRNColorScheme();
  return hydrated && scheme === 'dark' ? 'dark' : 'light';
}
