import { ApiError, createParentApi } from '@ai-tutor/api';
import { Platform } from 'react-native';

import { learningAuthSession } from '@/shared/auth-session';
import { config } from '@/shared/config';

export const parentApi = createParentApi({
  baseUrl: config.apiBaseUrl,
  web: Platform.OS === 'web',
  ...learningAuthSession,
});

export function studentErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 400:
        return '입력한 학생 정보를 확인해 주세요.';
      case 401:
        return '로그인 상태를 확인하지 못했어요. 다시 시도해 주세요.';
      case 403:
        return '학생 관리 요청이 거부됐어요. 화면을 새로고침하고 다시 시도해 주세요.';
      case 404:
        return '접근할 수 없는 학생 계정이에요.';
      case 409:
        return '이미 사용 중인 로그인 ID예요.';
    }
  }
  return '학생 관리 요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.';
}
