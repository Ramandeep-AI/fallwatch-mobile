import { useState } from 'react';
import { Dimensions, StyleSheet, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';

import { Text, View, useThemeColor } from '@/components/Themed';
import type { DailyStat } from '@/lib/types';

const DAYS = 14;
const PLOT_HEIGHT = 110;
const BAR_GAP = 4;
const SEGMENT_GAP = 2;
const CAP_RADIUS = 3;

interface DayBar {
  date: string;
  count: number;
  falls: number;
}

// The server buckets by UTC calendar day (func.date on UTC timestamps),
// so the day grid must be built in UTC too.
function lastNDays(stats: DailyStat[]): DayBar[] {
  const byDate = new Map(stats.map((s) => [s.date, s]));
  const days: DayBar[] = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    const stat = byDate.get(key);
    days.push({ date: key, count: stat?.count ?? 0, falls: stat?.falls ?? 0 });
  }
  return days;
}

// Rounded data end at the top, square end at the baseline.
function roundedTopRect(x: number, y: number, w: number, h: number, r: number): string {
  const radius = Math.min(r, w / 2, h);
  return [
    `M${x},${y + h}`,
    `V${y + radius}`,
    `Q${x},${y} ${x + radius},${y}`,
    `H${x + w - radius}`,
    `Q${x + w},${y} ${x + w},${y + radius}`,
    `V${y + h}`,
    'Z',
  ].join(' ');
}

function formatDay(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

// Screen padding (32) + card padding (32) + card border (2). Used only for the
// first paint; onLayout corrects the estimate once real layout lands.
const HORIZONTAL_CHROME = 66;

export default function FallsTrendChart({
  stats,
  pending = false,
}: {
  stats: DailyStat[];
  pending?: boolean;
}) {
  const [width, setWidth] = useState(() =>
    Math.max(Dimensions.get('window').width - HORIZONTAL_CHROME, 160),
  );
  const fallColor = useThemeColor({}, 'chartFall');
  const otherColor = useThemeColor({}, 'chartOther');
  const border = useThemeColor({}, 'border');
  const muted = useThemeColor({}, 'textMuted');

  const days = lastNDays(stats);
  const max = Math.max(...days.map((d) => d.count));

  const onLayout = (e: LayoutChangeEvent) => {
    const measured = e.nativeEvent.layout.width;
    if (measured > 0 && Math.abs(measured - width) > 1) setWidth(measured);
  };

  const barWidth = (width - BAR_GAP * (DAYS - 1)) / DAYS;
  const scale = max > 0 ? PLOT_HEIGHT / max : 0;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Last 14 days</Text>
        {max > 0 ? (
          <Text style={[styles.peak, { color: muted }]}>peak {max}/day</Text>
        ) : null}
      </View>

      <View style={styles.legendRow}>
        <View style={[styles.legendDot, { backgroundColor: fallColor }]} />
        <Text style={[styles.legendLabel, { color: muted }]}>Falls</Text>
        <View style={[styles.legendDot, styles.legendGap, { backgroundColor: otherColor }]} />
        <Text style={[styles.legendLabel, { color: muted }]}>Other events</Text>
      </View>

      <View onLayout={onLayout} style={styles.plot}>
        {max > 0 ? (
          <Svg width={width} height={PLOT_HEIGHT + 1}>
            {days.map((day, i) => {
              const x = i * (barWidth + BAR_GAP);
              // keep a sliver visible for tiny non-zero counts
              const fallsH = day.falls > 0 ? Math.max(day.falls * scale, 2) : 0;
              const othersH = day.count - day.falls > 0 ? Math.max((day.count - day.falls) * scale, 2) : 0;
              const marks = [];
              if (fallsH > 0 && othersH > 0) {
                const othersY = PLOT_HEIGHT - fallsH - SEGMENT_GAP - othersH;
                marks.push(
                  <Path
                    key={`${day.date}-o`}
                    d={roundedTopRect(x, othersY, barWidth, othersH, CAP_RADIUS)}
                    fill={otherColor}
                  />,
                  <Rect
                    key={`${day.date}-f`}
                    x={x}
                    y={PLOT_HEIGHT - fallsH}
                    width={barWidth}
                    height={fallsH}
                    fill={fallColor}
                  />,
                );
              } else if (fallsH > 0 || othersH > 0) {
                const h = Math.max(fallsH, othersH);
                marks.push(
                  <Path
                    key={day.date}
                    d={roundedTopRect(x, PLOT_HEIGHT - h, barWidth, h, CAP_RADIUS)}
                    fill={fallsH > 0 ? fallColor : otherColor}
                  />,
                );
              }
              return marks;
            })}
            <Line
              x1={0}
              y1={PLOT_HEIGHT + 0.5}
              x2={width}
              y2={PLOT_HEIGHT + 0.5}
              stroke={border}
              strokeWidth={1}
            />
          </Svg>
        ) : (
          <View style={[styles.empty, { height: PLOT_HEIGHT }]}>
            {pending ? null : (
              <Text style={[styles.emptyText, { color: muted }]}>
                No events in the last 14 days.
              </Text>
            )}
          </View>
        )}
      </View>

      <View style={styles.axisRow}>
        <Text style={[styles.axisLabel, { color: muted }]}>{formatDay(days[0].date)}</Text>
        <Text style={[styles.axisLabel, { color: muted }]}>Today</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: 'transparent' },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    backgroundColor: 'transparent',
  },
  title: { fontSize: 15, fontWeight: '600' },
  peak: { fontSize: 12 },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
    backgroundColor: 'transparent',
  },
  legendDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  legendGap: { marginLeft: 14 },
  legendLabel: { fontSize: 12 },
  plot: { backgroundColor: 'transparent' },
  empty: { alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 13 },
  axisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    backgroundColor: 'transparent',
  },
  axisLabel: { fontSize: 11 },
});
