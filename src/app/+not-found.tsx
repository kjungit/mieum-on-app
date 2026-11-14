import { Redirect } from 'expo-router';

// 딥링크(mieumonapp://...)가 없는 경로로 들어오면 expo-router의 영문 기본 화면 대신 첫 화면으로 보낸다.
export default function NotFoundScreen() {
  return <Redirect href="/" />;
}
