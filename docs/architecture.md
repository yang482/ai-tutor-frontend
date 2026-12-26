# 아키텍처

pnpm workspace로 관리하는 Expo 앱 두 개와 공유 패키지입니다. 서버 데이터는 TanStack Query로, 화면은 React Native Web과 Expo Router로 만듭니다.

## 구성

```text
apps/learning     학생·부모용 학습 앱
apps/admin        관리자 웹
packages/api      백엔드 HTTP 클라이언트와 응답 변환
packages/domain   학습 타입과 화면 정책
packages/ui       두 앱이 함께 쓰는 컴포넌트
```

각 앱의 `src`는 다음과 같이 나눕니다.

- `app` — Expo Router 라우트, 레이아웃, 접근 가드
- `features/<기능>` — `screens`, `components`, `hooks`, `api`(Query와 mutation), `platform`(플랫폼별 처리)
- `shared` — 앱 전체가 쓰는 설정, 저장소, Query 클라이언트

`packages/api`와 `packages/domain`은 React Native와 브라우저에 의존하지 않습니다.

## 서버와의 관계

- 학습 상태(`AWAITING_QUESTION`, `REVIEWING_PROBLEM`, `SOLVING`, `COMPLETED`)는 백엔드가 결정합니다. `packages/domain`의 정책은 버튼 노출과 입력 가능 여부만 정합니다.
- 풀이 제출이나 힌트 요청에는 낙관적 업데이트를 쓰지 않습니다. 응답으로 캐시를 갱신하거나 관련 Query를 다시 조회합니다.
- 실시간 변경은 WebSocket(`use-session-updates`)으로 알림을 받고, 세션과 이력은 HTTP API로 다시 읽습니다.
- 오류는 ProblemDetail 형식입니다. 화면에서 구분해야 하는 오류는 `code`(`SUBJECT_DISABLED`, `SUBJECT_NOT_PERMITTED`)로 확인합니다. `code`가 있는 `403`은 로그인 문제가 아니라 과목 조건 위반입니다.
- 인증 상태는 각 앱의 `features/auth/auth-context.tsx`가 관리합니다.
- 웹의 갱신 쿠키는 HttpOnly라서 서버만 지울 수 있습니다. 로그아웃 요청이 실패하거나 10초 안에 끝나지 않으면 `createWebLogout`이 브라우저에 표시를 남겨 자동 로그인을 막고, 화면을 다시 열 때 로그아웃부터 재시도합니다.

## iOS와 Android

하나의 코드로 모바일까지 넓힐 수 있도록 Expo를 선택했지만, 현재 검증한 대상은 웹뿐입니다. iOS와 Android는 기기에서 확인하지 않은 확장 영역이며 문제 사진 첨부는 구현되어 있지 않습니다.

플랫폼마다 다른 처리는 `.native.ts` 파일이나 기능의 `platform` 디렉터리에 모아 둡니다.
