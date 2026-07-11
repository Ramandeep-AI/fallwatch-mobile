import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
} from 'react-native';

import { Text, View, useThemeColor } from '@/components/Themed';
import { capitalize, timeAgo } from '@/lib/format';
import { useServer } from '@/lib/server';
import type { FallEvent } from '@/lib/types';

const PAGE_SIZE = 25;

export default function EventsScreen() {
  const { config, client } = useServer();
  const enabled = client !== null;
  const [eventType, setEventType] = useState<string | undefined>(undefined);
  const [deviceId, setDeviceId] = useState<number | undefined>(undefined);

  const devices = useQuery({
    queryKey: ['devices', config?.url],
    queryFn: () => client!.devices(),
    enabled,
    staleTime: 300_000,
  });

  const events = useInfiniteQuery({
    queryKey: ['events', config?.url, eventType ?? 'all', deviceId ?? 'all'],
    queryFn: ({ pageParam }) =>
      client!.events({
        limit: PAGE_SIZE,
        offset: pageParam,
        event_type: eventType,
        device_id: deviceId,
      }),
    initialPageParam: 0,
    getNextPageParam: (last) => {
      const next = last.offset + last.items.length;
      return next < last.total ? next : undefined;
    },
    enabled,
  });

  const items = useMemo(
    () => events.data?.pages.flatMap((page) => page.items) ?? [],
    [events.data],
  );
  const total = events.data?.pages[0]?.total;
  const muted = useThemeColor({}, 'textMuted');

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipBar}
        contentContainerStyle={styles.chipRow}>
        <Chip label="All" selected={eventType === undefined} onPress={() => setEventType(undefined)} />
        <Chip label="Falls" selected={eventType === 'fall'} onPress={() => setEventType('fall')} />
        <View style={[styles.chipDivider, { backgroundColor: muted }]} />
        <Chip
          label="All rooms"
          selected={deviceId === undefined}
          onPress={() => setDeviceId(undefined)}
        />
        {(devices.data ?? []).map((d) => (
          <Chip
            key={d.id}
            label={d.location}
            selected={deviceId === d.id}
            onPress={() => setDeviceId(deviceId === d.id ? undefined : d.id)}
          />
        ))}
      </ScrollView>

      <FlatList
        data={items}
        keyExtractor={(e) => String(e.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={events.isRefetching} onRefresh={() => events.refetch()} />
        }
        ListHeaderComponent={
          total !== undefined ? (
            <Text style={[styles.count, { color: muted }]}>
              {total} event{total === 1 ? '' : 's'}
            </Text>
          ) : null
        }
        renderItem={({ item }) => <EventRow event={item} />}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (events.hasNextPage && !events.isFetchingNextPage) {
            events.fetchNextPage();
          }
        }}
        ListFooterComponent={
          events.isFetchingNextPage ? <ActivityIndicator style={styles.footer} /> : null
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            {events.isPending ? (
              <ActivityIndicator />
            ) : events.isError ? (
              <Text style={[styles.emptyText, { color: muted }]}>
                Could not load events — pull to retry.
              </Text>
            ) : (
              <Text style={[styles.emptyText, { color: muted }]}>
                No events match these filters.
              </Text>
            )}
          </View>
        }
      />
    </View>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const tint = useThemeColor({}, 'tint');
  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const text = useThemeColor({}, 'text');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected
          ? { backgroundColor: tint, borderColor: tint }
          : { backgroundColor: card, borderColor: border },
        pressed && { opacity: 0.7 },
      ]}>
      <Text style={[styles.chipLabel, { color: selected ? '#ffffff' : text }]}>{label}</Text>
    </Pressable>
  );
}

function EventRow({ event }: { event: FallEvent }) {
  const router = useRouter();
  const card = useThemeColor({}, 'card');
  const border = useThemeColor({}, 'border');
  const muted = useThemeColor({}, 'textMuted');
  const fallColor = useThemeColor({}, 'chartFall');
  const otherColor = useThemeColor({}, 'chartOther');

  const isFall = event.event_type === 'fall';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/event/${event.id}`)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: card, borderColor: border, opacity: pressed ? 0.7 : 1 },
      ]}>
      <View style={[styles.rowDot, { backgroundColor: isFall ? fallColor : otherColor }]} />
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>
          {capitalize(event.event_type)} — {event.device.location}
        </Text>
        <Text style={[styles.rowSub, { color: muted }]}>
          {(event.person ? `${event.person.name} · ` : '') + timeAgo(event.timestamp)}
        </Text>
      </View>
      <Text style={[styles.rowConfidence, { color: muted }]}>
        {Math.round(event.confidence * 100)}%
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  chipBar: { flexGrow: 0 },
  chipRow: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
    gap: 8,
    alignItems: 'center',
  },
  chip: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipLabel: { fontSize: 13, fontWeight: '600' },
  chipDivider: { width: 1, height: 18, opacity: 0.3, marginHorizontal: 4 },
  listContent: { padding: 16, paddingTop: 8, flexGrow: 1 },
  count: { fontSize: 12, marginBottom: 8 },
  row: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowDot: { width: 10, height: 10, borderRadius: 5 },
  rowBody: { flex: 1, backgroundColor: 'transparent', gap: 3 },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 13 },
  rowConfidence: { fontSize: 13, fontWeight: '600' },
  footer: { paddingVertical: 16 },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    backgroundColor: 'transparent',
  },
  emptyText: { fontSize: 14 },
});
