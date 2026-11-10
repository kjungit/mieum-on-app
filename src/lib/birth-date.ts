// 가입 화면의 생년월일 입력. 네이티브 날짜 선택기 의존성을 더하지 않고 숫자만 받아 YYYY-MM-DD로 맞춘다.

/** 숫자만 남기고 8자리까지 받아 입력 중에 하이픈을 끼워 넣는다: 19900101 → 1990-01-01 */
export function formatBirthDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

/** 실제로 존재하는 날짜이고 오늘보다 앞선 날인지. 서버의 @Past와 같은 조건이다. */
export function isValidPastDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return false;
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return date.getTime() < todayUtc;
}
