import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandColor, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL;

export type ConsentCheckboxProps = {
  label: string;
  checked: boolean;
  onToggle: () => void;
  // 웹의 공개 페이지 경로(/terms, /privacy). 있으면 오른쪽에 "보기"를 띄워 앱 위 브라우저 시트로 연다.
  documentPath?: string;
  bold?: boolean;
};

export function ConsentCheckbox({ label, checked, onToggle, documentPath, bold }: ConsentCheckboxProps) {
  const theme = useTheme();

  return (
    <View style={styles.row}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={label}
        hitSlop={Spacing.one}
        style={styles.toggle}
      >
        <View
          style={[
            styles.box,
            { borderColor: checked ? BrandColor : theme.textSecondary },
            checked && { backgroundColor: BrandColor },
          ]}
        >
          {checked ? (
            <ThemedText type="smallBold" style={styles.check}>
              ✓
            </ThemedText>
          ) : null}
        </View>
        <ThemedText type={bold ? 'smallBold' : 'small'} style={styles.label}>
          {label}
        </ThemedText>
      </Pressable>
      {documentPath && WEB_URL ? (
        <Pressable
          onPress={() => void WebBrowser.openBrowserAsync(`${WEB_URL}${documentPath}`).catch(() => undefined)}
          accessibilityRole="link"
          hitSlop={Spacing.one}
        >
          <ThemedText type="small" themeColor="textSecondary" style={styles.view}>
            보기
          </ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  toggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  box: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    color: '#ffffff',
    fontSize: 12,
    lineHeight: 14,
  },
  label: {
    flex: 1,
  },
  view: {
    textDecorationLine: 'underline',
  },
});
