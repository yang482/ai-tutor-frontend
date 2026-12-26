import { ApiError } from '@ai-tutor/api';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../auth-context';
import { authStyles as styles } from '../auth-styles';

export function ChangePasswordScreen() {
  const { status, changePassword, home } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const canSubmit =
    !!currentPassword &&
    newPassword.length >= 8 &&
    newPassword.length <= 128 &&
    newPassword === confirmation &&
    !submitting;

  async function submit() {
    if (!canSubmit || status !== 'authenticated') {
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
      router.replace('/');
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.status === 400
          ? '현재 비밀번호를 확인해 주세요.'
          : '비밀번호를 변경하지 못했어요. 잠시 후 다시 시도해 주세요.',
      );
    } finally {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>비밀번호 변경</Text>
          <Text style={styles.description}>변경 후 새 비밀번호로 다시 로그인해 주세요.</Text>
          <Text style={styles.label}>현재 비밀번호</Text>
          <TextInput
            accessibilityLabel="현재 비밀번호"
            autoComplete="current-password"
            maxLength={128}
            onChangeText={setCurrentPassword}
            secureTextEntry
            style={styles.input}
            value={currentPassword}
          />
          <Text style={styles.label}>새 비밀번호</Text>
          <TextInput
            accessibilityLabel="새 비밀번호"
            autoComplete="new-password"
            maxLength={128}
            onChangeText={setNewPassword}
            placeholder="8자 이상 입력해 주세요"
            secureTextEntry
            style={styles.input}
            value={newPassword}
          />
          <Text style={styles.label}>새 비밀번호 확인</Text>
          <TextInput
            accessibilityLabel="새 비밀번호 확인"
            autoComplete="new-password"
            maxLength={128}
            onChangeText={setConfirmation}
            onSubmitEditing={() => void submit()}
            secureTextEntry
            style={styles.input}
            value={confirmation}
          />
          {!!confirmation && confirmation !== newPassword && (
            <Text style={styles.error}>비밀번호가 서로 달라요.</Text>
          )}
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            accessibilityRole="button"
            disabled={!canSubmit || status !== 'authenticated'}
            onPress={() => void submit()}
            style={[styles.primaryButton, !canSubmit && styles.disabled]}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>비밀번호 변경</Text>
            )}
          </Pressable>
          <Pressable onPress={() => router.replace(home)} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>돌아가기</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
