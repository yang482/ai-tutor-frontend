# AI 튜터 프론트엔드

[![CI](https://github.com/yang482/ai-tutor-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/yang482/ai-tutor-frontend/actions/workflows/ci.yml)

[AI 튜터 백엔드](https://github.com/yang482/ai-tutor-backend)를 사용하는 학생·부모용 학습 웹과 관리자 웹입니다. Expo로 만들었으며 현재 지원하는 플랫폼은 웹입니다. [iOS와 Android](#ios와-android)는 검증하지 않은 확장 영역입니다.

> [!IMPORTANT]
> 학습과 참고용으로 공개한 프로젝트이며, 운영 중인 서비스가 아닙니다.
>
> - 실제 학생에게 제공하려면 개인정보 보호, 보호자 동의, 보안을 운영자가 직접 준비하고 책임져야 합니다. 백엔드의 [운영 전 확인](https://github.com/yang482/ai-tutor-backend#운영-전-확인)을 먼저 읽어 주세요.
> - AI의 문제 판독, 힌트, 정답 판정은 틀릴 수 있습니다. 학생이 쓰기 전에 답변 품질을 검수하고, AI 답변이 틀릴 수 있다고 이용자에게 알려 주세요.

## 시작하기

Node.js 24.3 이상을 권장합니다. pnpm이 없으면 `npm install -g pnpm@10.33.2`로 먼저 설치하세요.

```bash
pnpm install
cp apps/learning/.env.example apps/learning/.env.local
cp apps/admin/.env.example apps/admin/.env.local
```

| 앱             | 실행                | 로컬 웹 주소             | API 설정                                          |
| -------------- | ------------------- | ------------------------ | ------------------------------------------------- |
| 학습·학생 관리 | `pnpm web:learning` | `http://localhost:19006` | `EXPO_PUBLIC_API_BASE_URL` (기본 포트 8080)       |
| 관리자 웹      | `pnpm web:admin`    | `http://localhost:19007` | `EXPO_PUBLIC_ADMIN_API_BASE_URL` (기본 포트 8081) |

백엔드의 `LEARNING_ALLOWED_ORIGINS`에는 학습 웹 주소를, `ADMIN_ALLOWED_ORIGINS`에는 관리자 웹 주소를 등록하세요.

### iOS와 Android

모바일 실행 명령은 남겨 두었지만 기기에서 검증하지 않았습니다. 문제 사진 첨부는 모바일에 구현되어 있지 않습니다.

```bash
pnpm start     # Expo 개발 서버
pnpm ios       # iOS 시뮬레이터 또는 연결된 기기
pnpm android   # Android 에뮬레이터 또는 연결된 기기
```

실기기에서는 `EXPO_PUBLIC_API_BASE_URL`에 `127.0.0.1` 대신 백엔드가 실행 중인 컴퓨터의 LAN 주소를 사용해야 합니다. 백엔드 학습 서버도 `SERVER_ADDRESS`를 `0.0.0.0`이나 LAN 주소로 바꿔 실행합니다.

## 구조

| 경로              | 역할                                   |
| ----------------- | -------------------------------------- |
| `apps/learning`   | 학생·부모용 학습 앱                    |
| `apps/admin`      | 웹 전용 관리자 앱                      |
| `packages/api`    | 플랫폼 독립적인 백엔드 HTTP 클라이언트 |
| `packages/domain` | 학습 도메인 타입과 UI 정책             |
| `packages/ui`     | 앱 공용 React Native 컴포넌트          |

## 검증

```bash
pnpm format:check
pnpm lint
pnpm typecheck
```

## 문서

- [아키텍처](docs/architecture.md)
- [기능 명세](https://github.com/yang482/ai-tutor-backend/blob/main/docs/specification.md)
- 백엔드 API — [인증](https://github.com/yang482/ai-tutor-backend/blob/main/docs/auth-api.md) · [학습](https://github.com/yang482/ai-tutor-backend/blob/main/docs/learning-api.md) · [부모](https://github.com/yang482/ai-tutor-backend/blob/main/docs/parent-api.md) · [관리자](https://github.com/yang482/ai-tutor-backend/blob/main/docs/admin-api.md)

## 알려진 제한

- 여러 탭이 동시에 로그인을 갱신하면 모든 탭이 로그아웃될 수 있습니다. 다시 로그인하면 됩니다.
- 화면 동작을 검증하는 자동 테스트가 아직 없습니다.

## 기여

[기여 안내](CONTRIBUTING.md)를 참고하세요. 보안 취약점은 [보안 정책](SECURITY.md)에 따라 비공개로 신고해 주세요.

## 라이선스

[Apache License 2.0](LICENSE)

외부 라이브러리에는 각자의 라이선스가 적용됩니다.
