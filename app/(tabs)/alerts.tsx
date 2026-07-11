import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
} from 'react-native';

import { Text, View, useThemeColor } from '@/components/Themed';
import { capitalize, formatClock, formatDuration, timeAgo } from '@/lib/format';
import { useServer } from '@/lib/server';
import type { Alert, FallEvent } from '@/lib/types';

const POLL_MS = 15_000;

// The platform records one alert row per notification channel; caregivers
// think in falls, so the app groups rows by event and acknowledges a whole
// group in one tap.
interface AlertGroup {
  eventId: number;
  event: FallEvent;
  rows: Alert[];
  openIds: number[];
  sentAt: string;
  acknowledgedAt: string | null;
}

function groupAlerts(alerts: Alert[]): AlertGroup[] {
  const groups = new Map<number, AlertGroup>();
  for (const alert of alerts) {
    let group = groups.get(alert.event_id);
    if (!group) {
      group = {
        eventId: alert.event_id,
        event: alert.event,
        rows: [],
        openIds: [],
        sentAt: alert.sent_at,
        acknowledgedAt: null,
      };
      groups.set(alert.event_id, group);
    }
    group.rows.push(alert);
    if (alert.acknowledged_at === null) {
      group.openIds.push(alert.id);
    }
    if (alert.sent_at < group.sentAt) group.sentAt = alert.sent_at;
  }
  for (const group of groups.values()) {
    if (group.openIds.length === 0) {
      group.acknowledgedAt = group.rows.reduce<string | null>(
        (latest, row) =>
          row.acknowledged_at && (!latest || row.acknowledged_at > latest)
            ? row.acknowledged_at
            : latest,
        null,
      );
    }
  }
  return [...groups.values()];
}

export default function AlertsScreen() {
  const { config, client } = useServer();
  const queryClient = useQueryClient();
  const enabled = client !== null;
  const hasKey = Boolean(config?.apiKey);

  const alertsKey = ['alerts-all', config?.url];
  const alerts = useQuery({
    queryKey: alertsKey,
    queryFn: () => client!.alerts({ limit: 100 }),
    enabled,
    refetchInterval: POLL_MS,
  });

  const [ackError, setAckError] = useState<string | null>(null);

  const acknowledge = useMutation({
    mutationFn: (ids: number[]) =>
      Promise.all(ids.map((id) => client!.acknowledgeAlert(id))),
    onMutate: async (ids) => {
      setAckError(null);
      await queryClient.cancelQueries({ queryKey: alertsKey });
      const previous = queryClient.getQueryData<Alert[]>(alertsKey);
      const now = new Date().toISOString();
      queryClient.setQueryData<Alert[]>(alertsKey, (old) =>
        old?.map((a) => (ids.includes(a.id) ? { ...a, acknowledged_at: now } : a)),
      );
      return { previous };
    },
    onError: (error, _ids, context) => {
      if (context?.previous) queryClient.setQueryData(alertsKey, context.previous);
      setAckError(error instanceof Error ? error.message : 'Could not acknowledge the alert.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: alertsKey });
      // the Home status board reads its own query
      queryClient.invalidateQueries({ queryKey: ['alerts-open', config?.url] });
    },
  });

  const sections = useMemo(() => {
    const groups = groupAlerts(alerts.data ?? []);
    const open = groups.filter((g) => g.openIds.length > 0);
    const acked = groups.filter((g) => g.openIds.length === 0);
    const result: { title: string; data: AlertGroup[] }[] = [];
    if (open.length > 0) result.push({ title: `Open (${open.length})`, data: open });
    if (acked.length > 0) result.push({ title: 'Acknowledged', data: acked });
    return result;
  }, [alerts.data]);

  const muted = useThemeColor({}, 'textMuted');
  const danger = useThemeColor({}, 'danger');
  const hasOpen = sections.some((s) => s.title.startsWith('Open'));

  return (
    <SectionList
      style={styles.container}
      contentContainerStyle={styles.content}
      sections={sections}
      keyExtractor={(item) => String(item.eventId)}
      stickySectionHeadersEnabled={false}
      refreshControl={
        <RefreshControl refreshing={alerts.isRefetching} onRefresh={() => alerts.refetch()} />
      }
      ListHeaderComponent={
        <>
          {ackError ? (
            <Text style={[styles.banner, { color: danger }]} accessibilityRole="alert">
              {ackError}
            </Text>
          ) : null}
          {hasOpen && !hasKey ? (
            <Text style={[styles.banner, { color: muted }]}>
              Acknowledging needs an API key — unpair in Settings and reconnect with one.
            </Text>
          ) : null}
        </>
      }
      renderSectionHeader={({ section }) => (
        <Text style={[styles.sectionTitle, { color: muted }]}>{section.title}</Text>
      )}
      renderItem={({ item }) => (
        <AlertGroupRow
          group={item}
          canAcknowledge={hasKey}
          acknowledging={
            acknowledge.isPending &&
            (acknowledge.variables?.some((id) => item.openIds.includes(id)) ?? false)
          }
          onAcknowledge={() => acknowledge.mutate(item.openIds)}
        />
      )}
      ListEmptyComponent={
        <View style={styles.empty}>
          {alerts.isPending ? (
            <ActivityIndicator />
          ) : alerts.isError ? (
            <Text style={[styles.emptyText, { color: muted }]}>
              Could not load alerts — pull to retry.
            </Text>
          ) : (
            <Text style={[styles.emptyText, { color: muted }]}>No alerts yet — all quiet.</Text>
          )}
        </View>
      }
    />
  );
}

function AlertGroupRow({
  group,
  canAcknowledge,
  acknowledging,
  onAcknowledge,
}: {
  group: AlertGroup;
  canAcknowledge: boolean;
  acknowledging: boolean;
  onAcknowledge: () => void;
}) {
  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const muted = useThemeColor({}, 'textMuted');
  const danger = useThemeColor({}, 'danger');
  const success = useThemeColor({}, 'success');
  const tint = useThemeColor({}, 'tint');

  const open = group.openIds.length > 0;
  const { event } = group;
  const title = `${capitalize(event.event_type)} — ${event.device.location}`;
  const who = event.person?.name;
  const confidence = `${Math.round(event.confidence * 100)}%`;
  const channels = group.rows.map((r) => r.alert_type).join(' · ');

  return (
    <View
      style={[
        styles.row,
        { backgroundColor: card, borderColor: border },
        open && { borderLeftColor: danger, borderLeftWidth: 3 },
      ]}>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={[styles.rowSub, { color: muted }]}>
          {(who ? `${who} · ` : '') +
            (open ? timeAgo(group.sentAt) : formatClock(group.sentAt)) +
            ` · ${confidence}`}
        </Text>
        {group.rows.length > 1 ? (
          <Text style={[styles.rowSub, { color: muted }]}>via {channels}</Text>
        ) : null}
        {!open && group.acknowledgedAt ? (
          <Text style={[styles.rowSub, { color: success }]}>
            ✓ acknowledged in {formatDuration(group.sentAt, group.acknowledgedAt)}
          </Text>
        ) : null}
      </View>
      {open ? (
        <Pressable
          accessibilityRole="button"
          disabled={!canAcknowledge || acknowledging}
          onPress={onAcknowledge}
          style={({ pressed }) => [
            styles.ackButton,
            { backgroundColor: tint },
            (!canAcknowledge || pressed) && { opacity: 0.5 },
          ]}>
          {acknowledging ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Text style={styles.ackLabel}>Acknowledge</Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32, flexGrow: 1 },
  banner: { fontSize: 13, marginBottom: 12, lineHeight: 18 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 8,
  },
  row: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowBody: { flex: 1, backgroundColor: 'transparent', gap: 3 },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 13 },
  ackButton: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 116,
    alignItems: 'center',
  },
  ackLabel: { color: '#ffffff', fontSize: 13, fontWeight: '600' },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  emptyText: { fontSize: 14 },
});
