import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { BrandColor, Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// expo-google-fonts는 굵기별로 별도 font family를 등록하므로(Noto Sans KR엔 가변 폰트가 없음) fontWeight
// 대신 정확한 family명을 지정해야 한다. 웹도 useFonts가 같은 이름으로 @font-face를 등록하고,
// react-native-web의 Text는 body의 font-family를 물려받지 않으므로 모든 플랫폼에서 지정한다.
const FontFamily = {
  medium: 'NotoSansKR_500Medium',
  bold: 'NotoSansKR_700Bold',
  black: 'NotoSansKR_900Black',
} as const;

// 웹에서 expo-font는 굵기 정보 없이(@font-face에 font-weight 없음) 각 family를 400으로 등록한다. 여기에
// fontWeight 700·900을 같이 주면 브라우저가 이미 굵은 글자에 합성 굵기를 한 번 더 입힌다 — 굵기별 family를
// 쓰는 스타일은 웹에서 fontWeight를 빼고, 네이티브에서만 준다.
function nativeWeight(weight: 500 | 700 | 900) {
  return Platform.OS === 'web' ? {} : { fontWeight: weight };
}

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return (
    <Text
      style={[
        { color: theme[themeColor ?? 'text'] },
        type === 'default' && styles.default,
        type === 'title' && styles.title,
        type === 'small' && styles.small,
        type === 'smallBold' && styles.smallBold,
        type === 'subtitle' && styles.subtitle,
        type === 'link' && styles.link,
        type === 'linkPrimary' && styles.linkPrimary,
        type === 'code' && styles.code,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  small: {
    fontSize: 14,
    lineHeight: 20,
    ...nativeWeight(500),
    fontFamily: FontFamily.medium,
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    ...nativeWeight(700),
    fontFamily: FontFamily.bold,
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    ...nativeWeight(500),
    fontFamily: FontFamily.medium,
  },
  title: {
    fontSize: 32,
    ...nativeWeight(900),
    lineHeight: 38,
    letterSpacing: -0.5,
    fontFamily: FontFamily.black,
  },
  subtitle: {
    fontSize: 22,
    lineHeight: 28,
    ...nativeWeight(700),
    fontFamily: FontFamily.bold,
  },
  link: {
    lineHeight: 30,
    fontSize: 14,
    fontFamily: FontFamily.medium,
  },
  linkPrimary: {
    lineHeight: 30,
    fontSize: 14,
    color: BrandColor,
    fontFamily: FontFamily.bold,
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
});
