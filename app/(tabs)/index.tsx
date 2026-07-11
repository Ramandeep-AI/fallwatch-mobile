import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet } from 'react-native';

import FallsTrendChart from '@/components/FallsTrendChart';
import { Text, View, useThemeColor } from '@/components/Themed';
import { timeAgo } from '@/lib/format';
import { useServer } from '@/lib/server';
import type { Alert } from '@/lib/types';

const POLL_MS = 15_000;

export default function HomeScreen() {
  const { config, client } = useServer();
  const enabled = client !== null;

  const health = useQuery({
    queryKey: ['health', config?.url],
    queryFn: () => client!.health(),
    enabled,
    refetchInterval: POLL_MS,
  });
  const openAlerts = useQuery({
    queryKey: ['alerts-open', config?.url],
    queryFn: () => client!.alerts({ acknowledged: false, limit: 50 }),
    enabled,
    refetchInterval: POLL_MS,
  });
  const summary = useQuery({
    queryKey: ['stats-summary', config?.url],
    queryFn: () => client!.statsSummary(),
    enabled,
    refetchInterval: POLL_MS,
  });
  const daily = useQuery({
    queryKey: ['stats-daily', config?.url],
    queryFn: () => client!.statsDaily(14),
    enabled,
    refetchInterval: 60_000,
  });

  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const muted = useThemeColor({}, 'textMuted');

  const host = config?.url.replace(/^https?:\/\//, '') ?? '';
  const connected = health.isSuccess && health.data.status === 'ok';
  const connectionLabel = connected
    ? `${host} · API healthy`
    : health.isPending
      ? `${host} · connecting…`
      : `${host} · unreachable`;

  const stats = summary.data;
  const cardStyle = [styles.card, { backgroundColor: card, borderColor: border }];
  const queries = [health, openAlerts, summary, daily];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={queries.some((q) => q.isRefetching)}
          onRefresh={() => queries.forEach((q) => q.refetch())}
        />
      }>
      <StatusBoard
        offline={health.isError || openAlerts.isError}
        loading={openAlerts.isPending}
        alerts={openAlerts.data ?? []}
      />
      <Text style={[styles.connection, { color: muted }]}>{connectionLabel}</Text>

      <View style={styles.grid}>
        <StatCard label="Total events" value={stats ? String(stats.total_events) : '—'} />
        <StatCard label="Events today" value={stats ? String(stats.events_today) : '—'} />
        <StatCard label="Falls today" value={stats ? String(stats.falls_today) : '—'} />
        <StatCard
          label="Avg. fall confidence"
          value={stats?.avg_confidence != null ? stats.avg_confidence.toFixed(2) : '—'}
        />
      </View>

      <View style={cardStyle}>
        <FallsTrendChart stats={daily.data ?? []} pending={daily.isPending} />
      </View>
    </ScrollView>
  );
}

function StatusBoard({
  offline,
  loading,
  alerts,
}: {
  offline: boolean;
  loading: boolean;
  alerts: Alert[];
}) {
  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const muted = useThemeColor({}, 'textMuted');
  const success = useThemeColor({}, 'success');
  const warning = useThemeColor({}, 'warning');
  const danger = useThemeColor({}, 'danger');

  const router = useRouter();

  if (alerts.length > 0) {
    const latest = alerts[0];
    // one fall can hold several channel rows; caregivers count falls
    const openFalls = new Set(alerts.map((a) => a.event_id)).size;
    const where = latest.event.person
      ? `${latest.event.device.location} · ${latest.event.person.name}`
      : latest.event.device.location;
    const when =
      openFalls > 1
        ? `${timeAgo(latest.sent_at)} · ${openFalls} open alerts`
        : timeAgo(latest.sent_at);
    return (
      <Pressable
        onPress={() => router.push('/alerts')}
        accessibilityRole="alert"
        style={({ pressed }) => [
          styles.card,
          styles.alertCard,
          { backgroundColor: danger, borderColor: danger, opacity: pressed ? 0.85 : 1 },
        ]}>
        <Text style={styles.alertTitle}>FALL DETECTED</Text>
        <Text style={styles.alertLine}>{where}</Text>
        <Text style={styles.alertSub}>{when} · tap to review</Text>
      </Pressable>
    );
  }

  const dotColor = offline ? warning : loading ? muted : success;
  const title = offline ? 'Connection lost' : loading ? 'Connecting…' : 'All clear';
  const sub = offline
    ? 'Status unknown — check the server and your connection.'
    : loading
      ? 'Fetching the latest status.'
      : 'No open alerts.';

  return (
    <View style={[styles.card, { backgroundColor: card, borderColor: border }]}>
      <View style={styles.statusRow}>
        <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
        <Text style={styles.statusText}>{title}</Text>
      </View>
      <Text style={[styles.statusSub, { color: muted }]}>{sub}</Text>
    </View>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const muted = useThemeColor({}, 'textMuted');
  return (
    <View style={[styles.card, styles.statCard, { backgroundColor: card, borderColor: border }]}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={[styles.statLabel, { color: muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 12 },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
  },
  alertCard: { alignItems: 'flex-start' },
  alertTitle: { color: '#ffffff', fontSize: 22, fontWeight: '800', letterSpacing: 0.5 },
  alertLine: { color: '#ffffff', fontSize: 15, fontWeight: '600', marginTop: 8 },
  alertSub: { color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'transparent',
  },
  statusDot: { width: 12, height: 12, borderRadius: 6 },
  statusText: { fontSize: 17, fontWeight: '600' },
  statusSub: { marginTop: 6, fontSize: 13 },
  connection: { fontSize: 12, textAlign: 'center', marginTop: -4 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    backgroundColor: 'transparent',
  },
  statCard: {
    flexBasis: '45%',
    flexGrow: 1,
  },
  statValue: { fontSize: 28, fontWeight: '700' },
  statLabel: { marginTop: 4, fontSize: 13 },
});
