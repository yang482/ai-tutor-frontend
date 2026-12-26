import { ApiError } from '@ai-tutor/api';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../auth-context';
import { authStyles as styles } from '../auth-styles';

export function RegisterScreen() {
  const { register, login, status, home } = useAuth();
  const [loginId, setLoginId] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);
  const valid =
    /^[a-z0-9_-]{1,32}$/i.test(loginId.trim()) &&
    nickname.trim() &&
    password.length >= 8 &&
    password.length <= 128 &&
    password === passwordConfirm;

  const submit = async () => {
    if (!valid || submitting || registered || status !== 'unauthenticated') {
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await register({
        loginId: loginId.trim(),
        nickname: nickname.trim(),
        password,
      });
      setRegistered(true);
      try {
        await login(loginId.trim(), password);
      } catch {
        setError('가입은 완료됐어요. 로그인 화면에서 다시 시도해 주세요.');
      }
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.status === 409
          ? '이미 사용 중인 로그인 ID이에요.'
          : '계정을 만들지 못했어요. 입력한 내용을 확인해 주세요.',
      );
    } finally {
      setPassword('');
      setPasswordConfirm('');
      setSubmitting(false);
    }
  };

  if (status === 'authenticated') {
    return <Redirect href={home} />;
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.brand}>AI 튜터</Text>
          <Text style={styles.title}>부모 계정 가입</Text>
          <Text style={styles.description}>부모 계정을 만든 뒤 학생 계정을 등록할 수 있어요.</Text>
          <Text style={styles.label}>로그인 ID</Text>
          <TextInput
            accessibilityLabel="로그인 ID"
            autoCapitalize="none"
            autoComplete="username"
            maxLength={32}
            onChangeText={setLoginId}
            placeholder="영문, 숫자, _, - (최대 32자)"
            placeholderTextColor="#9aa59f"
            style={styles.input}
            value={loginId}
          />
          <Text style={styles.label}>별명</Text>
          <TextInput
            accessibilityLabel="별명"
            maxLength={40}
            onChangeText={setNickname}
            placeholder="사용할 별명을 입력해 주세요"
            placeholderTextColor="#9aa59f"
            style={styles.input}
            value={nickname}
          />
          <Text style={styles.label}>비밀번호</Text>
          <TextInput
            accessibilityLabel="비밀번호"
            autoComplete="new-password"
            onChangeText={setPassword}
            placeholder="8자 이상 입력해 주세요"
            placeholderTextColor="#9aa59f"
            secureTextEntry
            style={styles.input}
            value={password}
          />
          <Text style={styles.label}>비밀번호 확인</Text>
          <TextInput
            accessibilityLabel="비밀번호 확인"
            onChangeText={setPasswordConfirm}
            onSubmitEditing={() => void submit()}
            placeholderTextColor="#9aa59f"
            secureTextEntry
            style={styles.input}
            value={passwordConfirm}
          />
          {!!passwordConfirm && password !== passwordConfirm && (
            <Text style={styles.error}>비밀번호가 서로 달라요.</Text>
          )}
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            disabled={!valid || submitting || registered || status === 'loading'}
            onPress={() => void submit()}
            style={[
              styles.primaryButton,
              (!valid || submitting || registered || status === 'loading') && styles.disabled,
            ]}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>가입하고 시작하기</Text>
            )}
          </Pressable>
          <Pressable onPress={() => router.replace('/')} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>로그인으로 돌아가기</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
