@AGENTS.md

## 오류 추적 (Sentry)

`@sentry/react-native`. `src/app/_layout.tsx`에서 `EXPO_PUBLIC_SENTRY_DSN`이 있을 때만 켜고 루트를 `Sentry.wrap`으로 감싼다. 성능 추적 0, PII 전송 끔. 네이티브 크래시는 SDK가 자동으로 잡지만 소스맵·dSYM 업로드는 `@sentry/react-native/expo` 플러그인 + `SENTRY_AUTH_TOKEN`이 있어야 한다 — 조직·프로젝트가 생기면 `app.json` plugins에 붙인다. 네이티브 모듈이라 다음 빌드는 prebuild가 다시 돌아야 한다(EAS는 자동).
