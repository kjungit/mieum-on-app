import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const PROVIDERS = [
  { key: 'kakao', label: '카카오로 계속하기', background: '#FEE500', textColor: '#181600' },
  { key: 'naver', label: '네이버로 계속하기', background: '#03C75A', textColor: '#ffffff' },
  { key: 'google', label: 'Google로 계속하기', background: '#ffffff', textColor: '#16181A', bordered: true },
] as const;

function handlePress() {
  Alert.alert('준비 중이에요', '소셜 로그인은 곧 지원할 예정이에요.');
}

// 카카오/네이버/구글 소셜 로그인은 기획상 Phase 2~3(MVP 범위 밖)이라 실제 연동 없이
// 버튼 UI만 먼저 둔다 — 탭하면 준비중 안내만 뜬다.
export function SocialAuthButtons() {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <View style={styles.dividerRow}>
        <View style={[styles.dividerLine, { backgroundColor: theme.backgroundSelected }]} />
        <ThemedText type="small" themeColor="textSecondary">
          또는
        </ThemedText>
        <View style={[styles.dividerLine, { backgroundColor: theme.backgroundSelected }]} />
      </View>

      {PROVIDERS.map((provider) => (
        <Pressable
          key={provider.key}
          onPress={handlePress}
          style={[
            styles.button,
            { backgroundColor: provider.background },
            'bordered' in provider && provider.bordered && { borderWidth: 1, borderColor: theme.backgroundSelected },
          ]}
        >
          <ThemedText type="smallBold" style={{ color: provider.textColor }}>
            {provider.label}
          </ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginVertical: Spacing.one,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  button: {
    borderRadius: Spacing.six,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
