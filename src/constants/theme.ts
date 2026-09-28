/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#16181A',
    background: '#FAF9F6',
    backgroundElement: '#F2F0EB',
    backgroundSelected: '#EDEAE3',
    textSecondary: 'rgba(22,24,26,0.55)',
  },
  dark: {
    text: '#FAF9F6',
    background: '#14171A',
    backgroundElement: '#1F2327',
    backgroundSelected: '#262B30',
    textSecondary: 'rgba(250,249,246,0.55)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

// 종합판정/성분 등급 4단계(괜찮음/주의/피하기/확인 필요). 라이트는 design-file/MieumON App.dc.html의
// 값을 그대로 쓰고, 다크는 동일 배경 대비를 위해 명도를 올린 변형.
export const GradeColors = {
  light: {
    G: { color: '#1F9C6B', tint: '#E9F5EF', border: 'rgba(31,156,107,0.22)' },
    Y: { color: '#C98A16', tint: '#FBF2E1', border: 'rgba(201,138,22,0.22)' },
    R: { color: '#D64A3F', tint: '#FCECEA', border: 'rgba(214,74,63,0.22)' },
    C: { color: '#5B7391', tint: '#EDF1F6', border: 'rgba(91,115,145,0.22)' },
  },
  dark: {
    G: { color: '#3FC78D', tint: 'rgba(63,199,141,0.16)', border: 'rgba(63,199,141,0.32)' },
    Y: { color: '#E0A83D', tint: 'rgba(224,168,61,0.16)', border: 'rgba(224,168,61,0.32)' },
    R: { color: '#E8695F', tint: 'rgba(232,105,95,0.16)', border: 'rgba(232,105,95,0.32)' },
    C: { color: '#8098B8', tint: 'rgba(128,152,184,0.16)', border: 'rgba(128,152,184,0.32)' },
  },
} as const;

export type Grade = keyof typeof GradeColors.light;

export const Fonts = Platform.select({
  ios: {
    sans: 'NotoSansKR_400Regular',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'NotoSansKR_400Regular',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

// app.json 스플래시 배경과 동일한 브랜드 포인트 컬러.
export const BrandColor = '#1F7A5E';
