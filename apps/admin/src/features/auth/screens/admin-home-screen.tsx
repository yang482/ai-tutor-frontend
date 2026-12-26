import { WebWorkspaceHeader } from '@ai-tutor/ui';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SubjectCatalog } from '@/features/subjects/components/subject-catalog';

import { useAuth } from '../auth-context';
import { authStyles as styles } from '../auth-styles';

export function AdminHomeScreen() {
  const { profile, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function signOut() {
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      // AuthProvider clears local state even when the server is unreachable.
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <WebWorkspaceHeader
        title="관리자"
        actions={
          <>
            <Text style={styles.label}>
              {profile?.nickname} ({profile?.loginId})
            </Text>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push('/change-password')}
              style={styles.workspaceAction}
            >
              <Text style={styles.secondaryButtonText}>비밀번호 변경</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={loggingOut}
              onPress={() => void signOut()}
              style={[styles.workspaceAction, loggingOut && styles.disabled]}
            >
              <Text style={styles.secondaryButtonText}>
                {loggingOut ? '로그아웃 중…' : '로그아웃'}
              </Text>
            </Pressable>
          </>
        }
      />
      <SubjectCatalog />
    </SafeAreaView>
  );
}
