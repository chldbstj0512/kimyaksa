export const C = {
  green: '#0e9f75',
  greenDark: '#0a6e55',
  greenLight: '#e9f7f2',
  bg: '#f4f6f5',
  line: '#e3e7e5',
  ink: '#111111',
  sub: '#4a5550',
  muted: '#7a847f',
  red: '#f0643c',
  redLight: '#fdeee9',
  amber: '#c98a00',
  white: '#ffffff',
  kakao: '#fee500',
};

export const T = {
  title: { fontSize: 22, fontWeight: '700' as const, color: C.ink },
  h2: { fontSize: 18, fontWeight: '700' as const, color: C.ink },
  body: { fontSize: 16, color: C.ink, lineHeight: 24 },
  small: { fontSize: 14, color: C.sub },
  caption: { fontSize: 12, color: C.muted },
};
