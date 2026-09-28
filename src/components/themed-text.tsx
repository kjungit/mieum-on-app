import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { BrandColor, Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// expo-google-fonts는 굵기별로 별도 font family를 등록하므로(Noto Sans KR엔 가변 폰트가 없음),
// 네이티브에서는 fontWeight 대신 정확한 family명을 지정해야 한다. 웹은 CSS 변수(Fonts.web)로 처리.
const NativeFontFamily = Platform.select({
  web: undefined,
  default: {
    medium: 'NotoSansKR_500Medium',
    bold: 'NotoSansKR_700Bold',
    black: 'NotoSansKR_900Black',
  },
});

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
    fontWeight: 500,
    ...(NativeFontFamily && { fontFamily: NativeFontFamily.medium }),
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 700,
    ...(NativeFontFamily && { fontFamily: NativeFontFamily.bold }),
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: 500,
    ...(NativeFontFamily && { fontFamily: NativeFontFamily.medium }),
  },
  title: {
    fontSize: 32,
    fontWeight: 900,
    lineHeight: 38,
    letterSpacing: -0.5,
    ...(NativeFontFamily && { fontFamily: NativeFontFamily.black }),
  },
  subtitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: 700,
    ...(NativeFontFamily && { fontFamily: NativeFontFamily.bold }),
  },
  link: {
    lineHeight: 30,
    fontSize: 14,
    ...(NativeFontFamily && { fontFamily: NativeFontFamily.medium }),
  },
  linkPrimary: {
    lineHeight: 30,
    fontSize: 14,
    color: BrandColor,
    ...(NativeFontFamily && { fontFamily: NativeFontFamily.bold }),
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
});
