import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';

import { AuthLayout } from '@/components/auth-layout';
import { Button } from '@/components/button';
import { SocialAuthButtons } from '@/components/social-auth-buttons';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { ApiError } from '@/lib/api/auth';

export default function SignUpScreen() {
  const { signUpAndSignIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canSubmit = useMemo(
    () => email.length > 0 && password.length >= 8 && nickname.length > 0,
    [email, password, nickname],
  );

  const handleSubmit = async () => {
    setErrorMessage(null);
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      await signUpAndSignIn(email.trim(), password, nickname.trim());
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
        setFieldErrors(Object.fromEntries(error.errors.map((fieldError) => [fieldError.field, fieldError.reason])));
      } else {
        setErrorMessage('회원가입에 실패했어요. 다시 시도해주세요.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout style={styles.form}>
      <ThemedText type="title" style={styles.title}>
        회원가입
      </ThemedText>

      <TextField
        value={email}
        onChangeText={setEmail}
        placeholder="이메일"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        errorMessage={fieldErrors.email}
      />
      <TextField
        value={password}
        onChangeText={setPassword}
        placeholder="비밀번호 (8자 이상)"
        secureTextEntry
        autoCapitalize="none"
        errorMessage={fieldErrors.password}
      />
      <TextField
        value={nickname}
        onChangeText={setNickname}
        placeholder="닉네임"
        errorMessage={fieldErrors.nickname}
      />

      {errorMessage ? (
        <ThemedText type="small" style={styles.error}>
          {errorMessage}
        </ThemedText>
      ) : null}

      <Button label="회원가입" loading={isSubmitting} disabled={!canSubmit} onPress={handleSubmit} style={styles.button} />

      <Link href="/sign-in" style={styles.link}>
        <ThemedText type="link" themeColor="textSecondary">
          이미 계정이 있으신가요? 로그인
        </ThemedText>
      </Link>

      <SocialAuthButtons />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.two,
  },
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
