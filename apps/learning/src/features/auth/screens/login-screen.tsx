import { ApiError } from '@ai-tutor/api';
import { LogoutPendingNotice } from '@ai-tutor/ui';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  clearRememberedLoginId,
  getRememberedLoginId,
  saveRememberedLoginId,
} from '@/shared/remembered-login-id-storage';

import { useAuth } from '../auth-context';
import { authStyles as styles } from '../auth-styles';

function errorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 401) {
    return '로그인 ID 또는 비밀번호를 확인해 주세요.';
  }
  if (error instanceof ApiError && error.status === 403) {
    return '이 화면에 접근할 수 있는 계정으로 로그인해 주세요.';
  }
  return '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';
}

export function LoginScreen() {
  const { login, status, home, logoutPending, retryLogout } = useAuth();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [rememberLoginId, setRememberLoginId] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getRememberedLoginId().then((savedLoginId) => {
      if (savedLoginId) {
        setLoginId(savedLoginId);
        setRememberLoginId(true);
      }
    });
  }, []);

  const submit = async () => {
    if (!loginId.trim() || !password || submitting || status !== 'unauthenticated') {
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await login(loginId.trim(), password);
      await (
        rememberLoginId ? saveRememberedLoginId(loginId.trim()) : clearRememberedLoginId()
      ).catch(() => {});
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPassword('');
      setSubmitting(false);
    }
  };

  if (status === 'authenticated' && !submitting) {
    return <Redirect href={home} />;
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.brand}>AI 튜터</Text>
          <Text style={styles.title}>로그인</Text>
          <Text style={styles.description}>학생 또는 부모 계정으로 로그인해 주세요.</Text>
          {logoutPending && <LogoutPendingNotice onRetry={retryLogout} />}
          <Text style={styles.label}>로그인 ID</Text>
          <TextInput
            accessibilityLabel="로그인 ID"
            autoCapitalize="none"
            autoComplete="username"
            onChangeText={setLoginId}
            placeholder="로그인 ID를 입력해 주세요"
            placeholderTextColor="#9aa59f"
            style={styles.input}
            value={loginId}
          />
          <Text style={styles.label}>비밀번호</Text>
          <TextInput
            accessibilityLabel="비밀번호"
            autoComplete="current-password"
            onChangeText={setPassword}
            onSubmitEditing={() => void submit()}
            placeholder="비밀번호를 입력해 주세요"
            placeholderTextColor="#9aa59f"
            secureTextEntry
            style={styles.input}
            value={password}
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: rememberLoginId }}
            onPress={() => setRememberLoginId((current) => !current)}
            style={({ pressed }) => [styles.rememberRow, pressed && styles.pressed]}
          >
            <MaterialIcons
              color={rememberLoginId ? '#39705d' : '#8b9791'}
              name={rememberLoginId ? 'check-box' : 'check-box-outline-blank'}
              size={22}
            />
            <Text style={styles.rememberText}>로그인 ID 저장</Text>
          </Pressable>
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            accessibilityRole="button"
            disabled={!loginId.trim() || !password || submitting}
            onPress={() => void submit()}
            style={({ pressed }) => [
              styles.primaryButton,
              (!loginId.trim() || !password || submitting) && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>로그인</Text>
            )}
          </Pressable>
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/register')}
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>부모 계정 가입</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
