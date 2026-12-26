import { ApiError, type SchoolLevel, type StudentProfile } from '@ai-tutor/api';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import { authStyles as styles } from '@/features/auth/auth-styles';
import { learningAuthSession } from '@/shared/auth-session';

import { parentApi, studentErrorMessage } from '../api/parent-api';

export const schoolLevels = {
  ELEMENTARY: { label: '초등', grades: 6 },
  MIDDLE: { label: '중등', grades: 3 },
  HIGH: { label: '고등', grades: 3 },
} satisfies Record<SchoolLevel, { label: string; grades: number }>;

type StudentFormProps = {
  student?: StudentProfile;
  reset?: boolean;
  onSave(version: number, student?: StudentProfile): Promise<void>;
  onCancel(): void;
  onMissing(): void;
};

export function StudentForm({ student, reset, onSave, onCancel, onMissing }: StudentFormProps) {
  const [loginId, setLoginId] = useState(student?.loginId ?? '');
  const [nickname, setNickname] = useState(student?.nickname ?? '');
  const [schoolLevel, setSchoolLevel] = useState<SchoolLevel>(student?.schoolLevel ?? 'ELEMENTARY');
  const [grade, setGrade] = useState(student?.grade ?? 1);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const passwordMismatch = !!confirmation && password !== confirmation;
  const validPassword =
    password.length >= 8 &&
    password.length <= 128 &&
    !passwordMismatch &&
    password === confirmation;
  const canSave =
    !saving &&
    (reset
      ? !!student && validPassword
      : !!nickname.trim() &&
        (!!student || (/^[a-z0-9_-]{1,32}$/i.test(loginId.trim()) && validPassword)));

  async function submit() {
    if (!canSave) {
      return;
    }
    const version = learningAuthSession.getSessionVersion();
    setSaving(true);
    setError('');
    try {
      if (reset && student) {
        await parentApi.resetStudentPassword(student.studentId, password);
        await onSave(version);
      } else {
        const profile = { nickname: nickname.trim(), schoolLevel, grade };
        const savedStudent = student
          ? await parentApi.updateStudent(student.studentId, profile)
          : await parentApi.createStudent({ ...profile, loginId: loginId.trim(), password });
        await onSave(version, savedStudent);
      }
    } catch (caught) {
      setError(studentErrorMessage(caught));
      if (
        caught instanceof ApiError &&
        caught.status === 404 &&
        version === learningAuthSession.getSessionVersion()
      ) {
        onMissing();
      }
    } finally {
      setPassword('');
      setConfirmation('');
      setSaving(false);
    }
  }

  const title = reset ? '학생 비밀번호 재설정' : student ? '학생 정보 수정' : '학생 등록';
  return (
    <View>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {student && (
        <Text style={styles.description}>
          {student.nickname} ({student.loginId})
        </Text>
      )}
      {reset && (
        <Text style={styles.description}>재설정 후 학생은 새 비밀번호로 다시 로그인해야 해요.</Text>
      )}
      {!student && (
        <>
          <Text style={styles.label}>학생 로그인 ID</Text>
          <TextInput
            accessibilityLabel="학생 로그인 ID"
            autoCapitalize="none"
            autoComplete="off"
            maxLength={32}
            editable={!saving}
            onChangeText={setLoginId}
            placeholder="영문, 숫자, _, -"
            style={styles.input}
            value={loginId}
          />
        </>
      )}
      {!reset && (
        <>
          <Text style={styles.label}>별명</Text>
          <TextInput
            accessibilityLabel="학생 별명"
            maxLength={40}
            editable={!saving}
            onChangeText={setNickname}
            style={styles.input}
            value={nickname}
          />
          <Text style={styles.label}>학교급</Text>
          <View style={styles.row}>
            {(Object.keys(schoolLevels) as SchoolLevel[]).map((level) => (
              <Pressable
                key={level}
                accessibilityRole="button"
                accessibilityState={{ selected: level === schoolLevel }}
                disabled={saving}
                onPress={() => {
                  setSchoolLevel(level);
                  setGrade((current) => Math.min(current, schoolLevels[level].grades));
                }}
                style={[styles.option, level === schoolLevel && styles.selectedOption]}
              >
                <Text
                  style={[styles.optionText, level === schoolLevel && styles.selectedOptionText]}
                >
                  {schoolLevels[level].label}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.label}>학년</Text>
          <View style={styles.row}>
            {Array.from({ length: schoolLevels[schoolLevel].grades }, (_, index) => index + 1).map(
              (value) => (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: value === grade }}
                  disabled={saving}
                  onPress={() => setGrade(value)}
                  style={[styles.option, value === grade && styles.selectedOption]}
                >
                  <Text style={[styles.optionText, value === grade && styles.selectedOptionText]}>
                    {value}학년
                  </Text>
                </Pressable>
              ),
            )}
          </View>
        </>
      )}
      {(!student || reset) && (
        <>
          <Text style={styles.label}>{reset ? '새 비밀번호' : '초기 비밀번호'}</Text>
          <TextInput
            accessibilityLabel={reset ? '새 비밀번호' : '초기 비밀번호'}
            autoComplete="new-password"
            editable={!saving}
            maxLength={128}
            onChangeText={setPassword}
            placeholder="8자 이상"
            secureTextEntry
            style={styles.input}
            value={password}
          />
          <Text style={styles.label}>비밀번호 확인</Text>
          <TextInput
            accessibilityLabel="비밀번호 확인"
            autoComplete="new-password"
            editable={!saving}
            maxLength={128}
            onChangeText={setConfirmation}
            onSubmitEditing={() => void submit()}
            secureTextEntry
            style={styles.input}
            value={confirmation}
          />
          {passwordMismatch && <Text style={styles.error}>비밀번호가 서로 달라요.</Text>}
        </>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        disabled={!canSave}
        onPress={() => void submit()}
        style={[styles.primaryButton, !canSave && styles.disabled]}
      >
        {saving ? (
          <ActivityIndicator accessibilityLabel="저장 중" color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>{reset ? '비밀번호 재설정' : '저장'}</Text>
        )}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={saving}
        onPress={onCancel}
        style={styles.secondaryButton}
      >
        <Text style={styles.secondaryButtonText}>닫기</Text>
      </Pressable>
    </View>
  );
}
