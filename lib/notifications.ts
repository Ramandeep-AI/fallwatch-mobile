import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// expo-notifications has no web implementation; the web dev build falls back
// to the browser Notification API where the user has granted it.
const isWeb = Platform.OS === 'web';

if (!isWeb) {
  Notifications.setNotificationHandler({
    // show fall alerts as banners with sound even while the app is foregrounded
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureNotificationSetup(): Promise<boolean> {
  if (isWeb) {
    if (typeof Notification === 'undefined') return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    try {
      return (await Notification.requestPermission()) === 'granted';
    } catch {
      return false;
    }
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('fall-alerts', {
      name: 'Fall alerts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return requested.granted;
}

export async function notifyFall(title: string, body: string): Promise<void> {
  if (__DEV__) {
    console.log(`[fallwatch] notification: ${title} — ${body}`);
  }
  if (isWeb) {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      // same tag: the browser coalesces duplicates from the dev double-mount
      new Notification(title, { body, tag: 'fallwatch-alert' });
    }
    return;
  }
  await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: true },
    trigger: null, // deliver immediately
  });
}

/**
 * Expo push token for remote push (M5). Needs an EAS projectId — run
 * `npx eas init` once to add it to app.json. Resolves null (never throws)
 * when unavailable: web, no projectId, or a simulator without push support.
 */
export async function getRemotePushToken(): Promise<string | null> {
  if (isWeb) return null;
  const projectId: string | undefined =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    if (__DEV__) {
      console.log('[fallwatch] no EAS projectId — remote push registration skipped');
    }
    return null;
  }
  try {
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return token.data;
  } catch (error) {
    if (__DEV__) console.log('[fallwatch] push token unavailable:', error);
    return null;
  }
}

export function deviceLabel(): string | undefined {
  return Constants.deviceName ?? undefined;
}

export function addNotificationTapListener(onTap: () => void): () => void {
  if (isWeb) {
    return () => {};
  }
  const subscription = Notifications.addNotificationResponseReceivedListener(() => onTap());
  return () => subscription.remove();
}
