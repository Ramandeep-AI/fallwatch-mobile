import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, View, useThemeColor } from '@/components/Themed';
import { ApiError, FallWatchClient, normalizeServerUrl } from '@/lib/api';
import { useServer } from '@/lib/server';

const DEMO_SERVER = 'http://13.135.223.53:8000';

export default function PairingScreen() {
  const { pair } = useServer();
  const router = useRouter();
  const [url, setUrl] = useState(DEMO_SERVER);
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tint = useThemeColor({}, 'tint');
  const border = useThemeColor({}, 'border');
  const card = useThemeColor({}, 'card');
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'textMuted');
  const danger = useThemeColor({}, 'danger');

  const connect = async () => {
    setBusy(true);
    setError(null);
    const serverUrl = normalizeServerUrl(url);
    try {
      await new FallWatchClient({ url: serverUrl }).health();
      await pair({ url: serverUrl, apiKey: apiKey.trim() || undefined });
      router.replace('/(tabs)');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not reach the server.');
    } finally {
      setBusy(false);
    }
  };

  const inputStyle = [styles.input, { borderColor: border, backgroundColor: card, color: text }];

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brandRow}>
            <View style={[styles.brandDot, { backgroundColor: tint }]} />
            <Text style={styles.brandTitle}>FallWatch</Text>
          </View>
          <Text style={[styles.subtitle, { color: muted }]}>Caregiver companion</Text>

          <Text style={styles.label}>Server address</Text>
          <TextInput
            style={inputStyle}
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder={DEMO_SERVER}
            placeholderTextColor={muted}
            editable={!busy}
          />

          <Text style={styles.label}>API key (optional)</Text>
          <TextInput
            style={inputStyle}
            value={apiKey}
            onChangeText={setApiKey}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            placeholder="Only needed to acknowledge alerts"
            placeholderTextColor={muted}
            editable={!busy}
          />

          {error ? (
            <Text style={[styles.error, { color: danger }]} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={connect}
            disabled={busy || url.trim().length === 0}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: tint, opacity: pressed || busy ? 0.7 : 1 },
            ]}>
            {busy ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.buttonLabel}>Connect</Text>
            )}
          </Pressable>

          <Text style={[styles.footnote, { color: muted }]}>
            Details are stored securely on this device and only ever sent to your FallWatch
            server.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: 'transparent',
  },
  brandDot: { width: 14, height: 14, borderRadius: 7 },
  brandTitle: { fontSize: 34, fontWeight: '700' },
  subtitle: { textAlign: 'center', fontSize: 16, marginTop: 4, marginBottom: 36 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 14 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  error: { marginTop: 14, fontSize: 14 },
  button: {
    marginTop: 24,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonLabel: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  footnote: { marginTop: 18, fontSize: 12, textAlign: 'center', lineHeight: 17 },
});
