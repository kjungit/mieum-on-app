import { Link, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AuthLayout } from '@/components/auth-layout';
import { Button } from '@/components/button';
import { ConsentCheckbox } from '@/components/consent-checkbox';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { SignUpCompletedButSignInFailed, useSession } from '@/lib/session';
import { ApiError } from '@/lib/api/auth';
import { formatBirthDateInput, isValidPastDate } from '@/lib/birth-date';

type ConsentKey = 'terms' | 'privacy' | 'sensitive';

// 알레르기는 건강에 관한 정보(개인정보 보호법상 민감정보)라 일반 개인정보와 따로 동의를 받는다.
// 문구와 항목은 법무 검토 후 확정한다.
const CONSENTS: { key: ConsentKey; label: string; documentPath: string }[] = [
  { key: 'terms', label: '[필수] 이용약관 동의', documentPath: '/terms' },
  { key: 'privacy', label: '[필수] 개인정보 수집·이용 동의', documentPath: '/privacy' },
  { key: 'sensitive', label: '[필수] 알레르기 등 건강정보 수집·이용 동의', documentPath: '/privacy' },
];

export default function SignUpScreen() {
  const { signUpAndSignIn } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [consents, setConsents] = useState<Record<ConsentKey, boolean>>({
    terms: false,
    privacy: false,
    sensitive: false,
  });
  const allAgreed = CONSENTS.every((consent) => consents[consent.key]);

  // 서버 SignUpRequest와 같은 제약(비밀번호 8~64자, 닉네임 공백 제외 1~20자, 생년월일은 과거 날짜). 여기서 막지 않으면
  // 400이 나서야 알 수 있다. 필수 동의 3개를 모두 체크해야 가입할 수 있다. 만 14세 미만은 서버가 거부한다.
  const canSubmit = useMemo(() => {
    const trimmedNickname = nickname.trim();
    return (
      email.trim().length > 0 &&
      password.length >= 8 &&
      password.length <= 64 &&
      trimmedNickname.length > 0 &&
      trimmedNickname.length <= 20 &&
      isValidPastDate(birthDate) &&
      allAgreed
    );
  }, [email, password, nickname, birthDate, allAgreed]);

  const toggleAll = () => {
    const next = !allAgreed;
    setConsents({ terms: next, privacy: next, sensitive: next });
  };

  const handleSubmit = async () => {
    setErrorMessage(null);
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      await signUpAndSignIn(email.trim(), password, nickname.trim(), birthDate);
    } catch (error) {
      if (error instanceof SignUpCompletedButSignInFailed) {
        // 가입은 됐다. 다시 가입을 누르면 이메일 중복이 나니 로그인 화면으로 보낸다.
        router.replace({ pathname: '/sign-in', params: { notice: error.message } });
        return;
      }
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
        textContentType="emailAddress"
        keyboardType="email-address"
        errorMessage={fieldErrors.email}
      />
      <TextField
        value={password}
        onChangeText={setPassword}
        placeholder="비밀번호 (8~64자)"
        secureTextEntry
        maxLength={64}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        errorMessage={fieldErrors.password}
      />
      <TextField
        value={nickname}
        onChangeText={setNickname}
        placeholder="닉네임 (20자 이하)"
        maxLength={20}
        errorMessage={fieldErrors.nickname}
      />
      <TextField
        value={birthDate}
        onChangeText={(text) => setBirthDate(formatBirthDateInput(text))}
        placeholder="생년월일 (YYYYMMDD)"
        keyboardType="number-pad"
        maxLength={10}
        errorMessage={fieldErrors.birthDate}
      />
      <ThemedText type="small" themeColor="textSecondary">
        생년월일로 본인 프로필이 만들어져요. 아이·가족 프로필은 가입 후 추가할 수 있어요.
      </ThemedText>

      <View style={styles.consents}>
        <ConsentCheckbox label="전체 동의" checked={allAgreed} onToggle={toggleAll} bold />
        {CONSENTS.map((consent) => (
          <ConsentCheckbox
            key={consent.key}
            label={consent.label}
            checked={consents[consent.key]}
            onToggle={() => setConsents((prev) => ({ ...prev, [consent.key]: !prev[consent.key] }))}
            documentPath={consent.documentPath}
          />
        ))}
      </View>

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
  consents: {
    gap: Spacing.two,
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
