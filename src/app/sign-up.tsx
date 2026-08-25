import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BrandColor, Spacing } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/lib/api/auth';

export default function SignUpScreen() {
  const { signUpAndSignIn } = useSession();
  const theme = useTheme();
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
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.form}>
          <ThemedText type="title" style={styles.title}>
            회원가입
          </ThemedText>

          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="이메일"
            placeholderTextColor={theme.textSecondary}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
          {fieldErrors.email ? <FieldError message={fieldErrors.email} /> : null}

          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="비밀번호 (8자 이상)"
            placeholderTextColor={theme.textSecondary}
            secureTextEntry
            autoCapitalize="none"
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
          {fieldErrors.password ? <FieldError message={fieldErrors.password} /> : null}

          <TextInput
            value={nickname}
            onChangeText={setNickname}
            placeholder="닉네임"
            placeholderTextColor={theme.textSecondary}
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
          {fieldErrors.nickname ? <FieldError message={fieldErrors.nickname} /> : null}

          {errorMessage ? (
            <ThemedText type="small" style={styles.error}>
              {errorMessage}
            </ThemedText>
          ) : null}

          <Pressable
            onPress={handleSubmit}
            disabled={isSubmitting || !canSubmit}
            style={[styles.button, (isSubmitting || !canSubmit) && styles.buttonDisabled]}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <ThemedText type="smallBold" style={styles.buttonText}>
                회원가입
              </ThemedText>
            )}
          </Pressable>

          <Link href="/sign-in" style={styles.link}>
            <ThemedText type="link" themeColor="textSecondary">
              이미 계정이 있으신가요? 로그인
            </ThemedText>
          </Link>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

function FieldError({ message }: { message: string }) {
  return (
    <ThemedText type="small" style={styles.error}>
      {message}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  form: {
    gap: Spacing.two,
  },
  title: {
    marginBottom: Spacing.one,
  },
  input: {
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 16,
  },
  button: {
    marginTop: Spacing.two,
    borderRadius: Spacing.six,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColor,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: '#ffffff',
  },
  error: {
    color: '#E5484D',
  },
  link: {
    marginTop: Spacing.two,
    alignSelf: 'center',
  },
});
