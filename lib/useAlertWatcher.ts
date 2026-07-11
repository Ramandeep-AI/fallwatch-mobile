import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import {
  addNotificationTapListener,
  deviceLabel,
  ensureNotificationSetup,
  getRemotePushToken,
  notifyFall,
} from './notifications';
import { useServer } from './server';

const POLL_MS = 15_000;

// Module-level so delivery stays single-shot even if the tree mounts twice
// (the web dev build hydrates and re-renders the whole app).
const notifiedIds = new Set<number>();

/**
 * Watches the open-alert poll (same query the Home board uses, so it is
 * deduplicated) and fires a local notification whenever a new alert appears
 * that wasn't known in this session. Alerts already open at launch don't
 * notify — the red board on Home covers those.
 */
export function useAlertWatcher() {
  const { config, client } = useServer();
  const router = useRouter();
  const [canNotify, setCanNotify] = useState(false);
  const knownIds = useRef<Set<number> | null>(null);

  const serverUrl = config?.url;
  const pushRegisteredFor = useRef<string | null>(null);

  useEffect(() => {
    knownIds.current = null; // new server: re-baseline instead of notifying for its backlog
    if (!serverUrl) return;
    let cancelled = false;
    ensureNotificationSetup().then(async (granted) => {
      if (cancelled) return;
      setCanNotify(granted);

      // Remote push (M5): registering the token is a write, so it needs the
      // API key; without one the app still works via local notifications.
      if (!granted || !client || !config?.apiKey) return;
      if (pushRegisteredFor.current === serverUrl) return;
      const token = await getRemotePushToken();
      if (!token || cancelled) return;
      try {
        await client.registerPushToken(token, deviceLabel());
        pushRegisteredFor.current = serverUrl;
        if (__DEV__) console.log('[fallwatch] push token registered with server');
      } catch (error) {
        if (__DEV__) console.log('[fallwatch] push token registration failed:', error);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverUrl, config?.apiKey]);

  useEffect(() => addNotificationTapListener(() => router.push('/alerts')), [router]);

  const openAlerts = useQuery({
    queryKey: ['alerts-open', serverUrl],
    queryFn: () => client!.alerts({ acknowledged: false, limit: 50 }),
    enabled: client !== null,
    refetchInterval: POLL_MS,
  });

  useEffect(() => {
    const alerts = openAlerts.data;
    if (!alerts) return;
    const ids = new Set(alerts.map((a) => a.id));
    if (knownIds.current === null) {
      knownIds.current = ids;
      return;
    }
    // one fall may carry several channel rows — notify once per event
    const freshRows = alerts.filter(
      (a) => !knownIds.current!.has(a.id) && !notifiedIds.has(a.event_id),
    );
    knownIds.current = ids;
    const fresh = [...new Map(freshRows.map((a) => [a.event_id, a])).values()];
    if (fresh.length === 0) return;
    fresh.forEach((a) => notifiedIds.add(a.event_id));
    if (__DEV__) {
      console.log(`[fallwatch] ${fresh.length} new open alert(s) detected`);
    }
    if (!canNotify) return;

    if (fresh.length === 1) {
      const alert = fresh[0];
      const where = alert.event.person
        ? `${alert.event.device.location} · ${alert.event.person.name}`
        : alert.event.device.location;
      void notifyFall(
        'Fall detected',
        `${where} · ${Math.round(alert.event.confidence * 100)}% confidence`,
      );
    } else {
      void notifyFall('Falls detected', `${fresh.length} new fall alerts — tap to review`);
    }
  }, [openAlerts.data, canNotify]);
}
