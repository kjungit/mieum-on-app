import { Link, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AuthLayout } from '@/components/auth-layout';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { ApiError } from '@/lib/api/auth';

export default function SignInScreen() {
  const { signIn } = useSession();
  // 가입 직후 자동 로그인만 실패했을 때 가입 화면이 넘겨주는 안내.
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (error) {
      setErrorMessage(error instanceof ApiError ? error.message : '로그인에 실패했어요. 다시 시도해주세요.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <ThemedText type="title" style={styles.title}>
        미음:ON
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        우리 가족이 먹는 것을, 먹기 전에 살펴보세요.
      </ThemedText>
      {notice ? (
        <ThemedText type="small" themeColor="textSecondary">
          {notice}
        </ThemedText>
      ) : null}

      <TextField
        value={email}
        onChangeText={setEmail}
        placeholder="이메일"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
      />
      <TextField
        value={password}
        onChangeText={setPassword}
        placeholder="비밀번호"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="password"
        textContentType="password"
      />

      {errorMessage ? (
        <ThemedText type="small" style={styles.error}>
          {errorMessage}
        </ThemedText>
      ) : null}

      <Button
        label="로그인"
        loading={isSubmitting}
        disabled={!email || !password}
        onPress={handleSubmit}
        style={styles.button}
      />

      <Link href="/sign-up" style={styles.link}>
        <ThemedText type="link" themeColor="textSecondary">
          계정이 없으신가요? 회원가입
        </ThemedText>
      </Link>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  title: {
    marginBottom: Spacing.one,
  },
  button: {
    marginTop: Spacing.two,
  },
  error: {
    color: '#D64A3F',
  },
  link: {
    marginTop: Spacing.two,
    alignSelf: 'center',
  },
});
