import { ApiError } from '@ai-tutor/api';
import { LogoutPendingNotice } from '@ai-tutor/ui';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../auth-context';
import { authStyles as styles } from '../auth-styles';

export function LoginScreen() {
  const { login, logoutPending, retryLogout } = useAuth();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const canSubmit = !!loginId.trim() && !!password && !submitting;

  async function submit() {
    if (!canSubmit) {
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await login(loginId.trim(), password);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        setError('로그인 ID 또는 비밀번호를 확인해 주세요.');
      } else if (caught instanceof ApiError && caught.status === 403) {
        setError('관리자 계정으로 로그인해 주세요.');
      } else {
        setError('로그인하지 못했어요. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      setPassword('');
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.brand}>AI 튜터</Text>
          <Text accessibilityRole="header" style={styles.title}>
            관리자 로그인
          </Text>
          <Text style={styles.description}>운영자가 발급한 관리자 계정으로 로그인해 주세요.</Text>
          {logoutPending && <LogoutPendingNotice onRetry={retryLogout} />}
          <Text style={styles.label}>로그인 ID</Text>
          <TextInput
            accessibilityLabel="로그인 ID"
            autoCapitalize="none"
            autoComplete="username"
            onChangeText={setLoginId}
            style={styles.input}
            value={loginId}
          />
          <Text style={styles.label}>비밀번호</Text>
          <TextInput
            accessibilityLabel="비밀번호"
            autoComplete="current-password"
            onChangeText={setPassword}
            onSubmitEditing={() => void submit()}
            secureTextEntry
            style={styles.input}
            value={password}
          />
          {!!error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            disabled={!canSubmit}
            onPress={() => void submit()}
            style={[styles.primaryButton, !canSubmit && styles.disabled]}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>로그인</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
