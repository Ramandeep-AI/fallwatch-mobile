import { useQuery } from '@tanstack/react-query';
import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';

import { Text, View, useThemeColor } from '@/components/Themed';
import { capitalize, formatClock, timeAgo } from '@/lib/format';
import { useServer } from '@/lib/server';

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const eventId = Number(id);
  const { config, client } = useServer();

  const event = useQuery({
    queryKey: ['event', config?.url, eventId],
    queryFn: () => client!.event(eventId),
    enabled: client !== null && Number.isFinite(eventId),
  });

  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const muted = useThemeColor({}, 'textMuted');
  const fallColor = useThemeColor({}, 'chartFall');
  const otherColor = useThemeColor({}, 'chartOther');

  if (client === null) {
    return <Redirect href="/pairing" />;
  }

  const data = event.data;
  const cardStyle = [styles.card, { backgroundColor: card, borderColor: border }];

  return (
    <>
      <Stack.Screen
        options={{
          title: data ? `${capitalize(data.event_type)} — ${data.device.location}` : 'Event',
        }}
      />
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {event.isPending ? (
          <ActivityIndicator style={styles.spinner} />
        ) : event.isError ? (
          <Text style={[styles.error, { color: muted }]}>
            {event.error instanceof Error ? event.error.message : 'Could not load this event.'}
          </Text>
        ) : data ? (
          <>
            <View style={cardStyle}>
              <View style={styles.titleRow}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: data.event_type === 'fall' ? fallColor : otherColor },
                  ]}
                />
                <Text style={styles.title}>{capitalize(data.event_type)}</Text>
              </View>
              <Text style={[styles.when, { color: muted }]}>
                {formatClock(data.timestamp)} · {timeAgo(data.timestamp)}
              </Text>
              <View style={styles.confidenceBlock}>
                <View style={styles.confidenceHeader}>
                  <Text style={[styles.confidenceLabel, { color: muted }]}>
                    Detection confidence
                  </Text>
                  <Text style={styles.confidenceValue}>
                    {Math.round(data.confidence * 100)}%
                  </Text>
                </View>
                <View style={[styles.confidenceTrack, { backgroundColor: border }]}>
                  <View
                    style={[
                      styles.confidenceFill,
                      {
                        backgroundColor: data.event_type === 'fall' ? fallColor : otherColor,
                        width: `${Math.round(data.confidence * 100)}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>

            <View style={cardStyle}>
              <Row label="Camera" value={data.device.name} muted={muted} />
              <Divider color={border} />
              <Row label="Location" value={data.device.location} muted={muted} />
              <Divider color={border} />
              <Row label="Device status" value={capitalize(data.device.status)} muted={muted} />
              {data.person ? (
                <>
                  <Divider color={border} />
                  <Row label="Resident" value={data.person.name} muted={muted} />
                  <Divider color={border} />
                  <Row
                    label="Risk level"
                    value={capitalize(data.person.risk_level)}
                    muted={muted}
                  />
                </>
              ) : null}
              <Divider color={border} />
              <Row label="Event ID" value={String(data.id)} muted={muted} />
            </View>

            {data.notes ? (
              <View style={cardStyle}>
                <Text style={[styles.notesLabel, { color: muted }]}>Notes</Text>
                <Text style={styles.notes}>{data.notes}</Text>
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </>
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

function Divider({ color }: { color: string }) {
  return <View style={[styles.divider, { backgroundColor: color }]} />;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 12 },
  spinner: { marginTop: 60 },
  error: { textAlign: 'center', marginTop: 60, fontSize: 14 },
  card: { borderRadius: 14, borderWidth: 1, padding: 16 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'transparent',
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  title: { fontSize: 22, fontWeight: '700' },
  when: { marginTop: 6, fontSize: 13 },
  confidenceBlock: { marginTop: 16, backgroundColor: 'transparent' },
  confidenceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
    backgroundColor: 'transparent',
  },
  confidenceLabel: { fontSize: 13 },
  confidenceValue: { fontSize: 13, fontWeight: '700' },
  confidenceTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  confidenceFill: { height: 6, borderRadius: 3 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 16,
    backgroundColor: 'transparent',
  },
  rowLabel: { fontSize: 14, fontWeight: '600' },
  rowValue: { fontSize: 14, flexShrink: 1 },
  divider: { height: 1 },
  notesLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  notes: { fontSize: 14, lineHeight: 20 },
});
