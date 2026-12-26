import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useAuth } from '@/features/auth/auth-context';
import { authStyles } from '@/features/auth/auth-styles';

/** "내 비밀번호 변경" and "로그아웃"; `inline` fits them into the web workspace header. */
export function ParentAccountActions({ inline = false }: { inline?: boolean }) {
  const { logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function signOut() {
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      // AuthProvider clears local state even when the server is unreachable.
    }
  }

  const style = inline ? styles.inline : authStyles.secondaryButton;
  return (
    <>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push('/change-password')}
        style={style}
      >
        <Text style={authStyles.secondaryButtonText}>내 비밀번호 변경</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={loggingOut}
        onPress={() => void signOut()}
        style={style}
      >
        <Text style={authStyles.secondaryButtonText}>
          {loggingOut ? '로그아웃 중…' : '로그아웃'}
        </Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  inline: { minHeight: 44, justifyContent: 'center' },
});
