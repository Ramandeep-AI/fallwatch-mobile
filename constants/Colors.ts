const tintColorLight = '#0d9488';
const tintColorDark = '#2dd4bf';

export default {
  light: {
    text: '#0f172a',
    textMuted: '#64748b',
    background: '#f8fafc',
    card: '#ffffff',
    border: '#e2e8f0',
    tint: tintColorLight,
    success: '#16a34a',
    danger: '#dc2626',
    warning: '#d97706',
    tabIconDefault: '#94a3b8',
    tabIconSelected: tintColorLight,
    // Chart series — validated (dataviz six checks) against the light card surface
    chartFall: '#dc2626',
    chartOther: '#0d9488',
  },
  dark: {
    text: '#f1f5f9',
    textMuted: '#94a3b8',
    background: '#0b1120',
    card: '#151e31',
    border: '#26324a',
    tint: tintColorDark,
    success: '#4ade80',
    danger: '#f87171',
    warning: '#fbbf24',
    tabIconDefault: '#64748b',
    tabIconSelected: tintColorDark,
    // Chart series — validated against the dark card surface
    chartFall: '#ef4444',
    chartOther: '#0d9488',
  },
};
