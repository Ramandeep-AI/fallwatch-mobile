import { Alert as RNAlert, Platform, Pressable, StyleSheet } from 'react-native';

import { Text, View, useThemeColor } from '@/components/Themed';
import { useServer } from '@/lib/server';

export default function SettingsScreen() {
  const { config, unpair } = useServer();
  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const muted = useThemeColor({}, 'textMuted');
  const danger = useThemeColor({}, 'danger');

  const confirmUnpair = () => {
    const message = 'Remove the saved server details from this device?';
    if (Platform.OS === 'web') {
      // RN's Alert is a no-op on web
      if (window.confirm(message)) void unpair();
      return;
    }
    RNAlert.alert('Unpair device', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Unpair', style: 'destructive', onPress: () => void unpair() },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
        <Row label="Server" value={config?.url ?? '—'} muted={muted} />
        <View style={[styles.divider, { backgroundColor: border }]} />
        <Row label="API key" value={config?.apiKey ? 'Set' : 'Not set'} muted={muted} />
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={confirmUnpair}
        style={({ pressed }) => [
          styles.unpairButton,
          { borderColor: danger, opacity: pressed ? 0.7 : 1 },
        ]}>
        <Text style={[styles.unpairLabel, { color: danger }]}>Unpair this device</Text>
      </Pressable>
    </View>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, { color: muted }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 16 },
  card: { borderRadius: 14, borderWidth: 1 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    gap: 16,
    backgroundColor: 'transparent',
  },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  rowValue: { fontSize: 14, flexShrink: 1 },
  divider: { height: 1, marginHorizontal: 16 },
  unpairButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  unpairLabel: { fontSize: 15, fontWeight: '600' },
});
