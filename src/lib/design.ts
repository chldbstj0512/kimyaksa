import type { TextStyle } from 'react-native';

/** 두알 디자인 토큰. 제품마다 색 하나를 갖고, 결과 막대까지 그 색이 이어진다. */
export const D = {
  ink: '#17181c',
  sub: '#565b66',
  muted: '#7d828d',
  line: '#e9ebf0',
  bg: '#f5f6f9',
  white: '#ffffff',
  warn: '#c23a1c',
  warnBg: '#fff0eb',
};
export const PILL = [
  { fg: '#ff6a4d', bg: '#ffefea' },
  { fg: '#4a6cf7', bg: '#edf1ff' },
  { fg: '#e5a100', bg: '#fff6de' },
  { fg: '#1f9d7a', bg: '#e6f6f0' },
];
export const F = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const t = (fontSize: number, fontWeight: TextStyle['fontWeight'], color = D.ink, lh = 1.45): TextStyle => ({ fontFamily: F, fontSize, fontWeight, color, lineHeight: Math.round(fontSize * lh), letterSpacing: fontSize >= 20 ? -0.5 : -0.2 });
export const X = {
  hero: t(30, '700', D.ink, 1.32),
  h1: t(24, '700', D.ink, 1.38),
  h2: t(19, '700'),
  h3: t(16, '600'),
  body: t(16, '400'),
  small: t(14, '400', D.sub),
  cap: t(13, '400', D.muted),
};
