import { type StudentProfile, type StudentSubjectAssignment, isApiError } from '@ai-tutor/api';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { authStyles } from '@/features/auth/auth-styles';
import { learningAuthSession } from '@/shared/auth-session';

import { parentApi, studentErrorMessage } from '../api/parent-api';
import { parentKeys, useStudentSubjects } from '../api/parent-queries';

type StudentSubjectsFormProps = {
  student: StudentProfile;
  onSaved(): void;
  onCancel(): void;
  onMissing(): void;
};

function saveErrorMessage(error: unknown) {
  if (isApiError(error, 400)) {
    return '과목 선택을 확인해 주세요. 같은 과목이 두 번 들어갔거나 빠진 값이 있어요.';
  }
  if (isApiError(error, 409)) {
    return '지금 지정할 수 없는 과목이 있어 저장하지 않았어요. 과목 목록을 다시 불러왔어요.';
  }
  return studentErrorMessage(error);
}

/** Lets a parent choose the subjects one student can learn, and saves them in one request. */
export function StudentSubjectsForm({
  student,
  onSaved,
  onCancel,
  onMissing,
}: StudentSubjectsFormProps) {
  const queryClient = useQueryClient();
  const queryKey = parentKeys.subjects(student.studentId);
  const subjects = useStudentSubjects(student.studentId);
  // null until the parent changes something: follow the server's assignment until then.
  const [selection, setSelection] = useState<ReadonlySet<string> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const assignment = subjects.data;
  const selected = selection ?? new Set(assignment?.assignedSubjectCodes);
  const eligibleCodes = new Set(assignment?.eligibleSubjects.map((subject) => subject.code));
  // Assigned but not offered now (hidden or not for the current school level). Kept unless
  // the parent clears it: leaving it out of the request deletes the assignment for good.
  const unlistedCodes =
    assignment?.assignedSubjectCodes.filter((code) => !eligibleCodes.has(code)) ?? [];
  const changed =
    selection !== null &&
    (selection.size !== assignment?.assignedSubjectCodes.length ||
      assignment.assignedSubjectCodes.some((code) => !selection.has(code)));

  function toggle(code: string) {
    setError('');
    setSelection(() => {
      const next = new Set(selected);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  }

  async function save() {
    if (!assignment || saving) {
      return;
    }
    const version = learningAuthSession.getSessionVersion();
    const subjectCodes = [
      ...assignment.eligibleSubjects.map((subject) => subject.code),
      ...unlistedCodes,
    ].filter((code) => selected.has(code));
    setSaving(true);
    setError('');
    try {
      const saved = await parentApi.replaceStudentSubjects(student.studentId, subjectCodes);
      if (version !== learningAuthSession.getSessionVersion()) {
        return;
      }
      queryClient.setQueryData<StudentSubjectAssignment>(queryKey, saved);
      setSelection(null);
      onSaved();
    } catch (caught) {
      if (version !== learningAuthSession.getSessionVersion()) {
        return;
      }
      setError(saveErrorMessage(caught));
      if (isApiError(caught, 409)) {
        // The whole request was refused and the stored assignment kept: show it again.
        setSelection(null);
        void subjects.refetch();
      } else if (isApiError(caught, 404)) {
        onMissing();
      }
    } finally {
      setSaving(false);
    }
  }

  const renderOption = (code: string, label: string, note?: string) => {
    const checked = selected.has(code);
    return (
      <Pressable
        key={code}
        accessibilityRole="checkbox"
        accessibilityState={{ checked, disabled: saving }}
        disabled={saving}
        onPress={() => toggle(code)}
        style={[styles.option, checked && authStyles.selectedOption]}
      >
        <Text style={styles.check}>{checked ? '☑' : '☐'}</Text>
        <View style={styles.optionLabel}>
          <Text style={[authStyles.optionText, checked && authStyles.selectedOptionText]}>
            {label}
          </Text>
          {note && <Text style={styles.note}>{note}</Text>}
        </View>
      </Pressable>
    );
  };

  return (
    <View>
      <Text accessibilityRole="header" style={authStyles.title}>
        학습 과목 지정
      </Text>
      <Text style={authStyles.description}>
        {student.nickname} ({student.loginId}) 학생이 학습할 과목을 고르세요. 지정한 과목만 학생
        화면에 표시돼요.
      </Text>
      {subjects.isPending && (
        <ActivityIndicator accessibilityLabel="과목을 불러오는 중" color="#39705d" />
      )}
      {subjects.isError && (
        <>
          <Text accessibilityRole="alert" style={authStyles.error}>
            {studentErrorMessage(subjects.error)}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void subjects.refetch()}
            style={authStyles.secondaryButton}
          >
            <Text style={authStyles.secondaryButtonText}>다시 불러오기</Text>
          </Pressable>
        </>
      )}
      {assignment && (
        <>
          <Text style={authStyles.label}>지정할 수 있는 과목</Text>
          {assignment.eligibleSubjects.length === 0 && (
            <Text style={styles.note}>이 학생의 학교급에 지정할 수 있는 과목이 없어요.</Text>
          )}
          <View style={styles.options}>
            {assignment.eligibleSubjects.map((subject) =>
              renderOption(subject.code, subject.name, subject.enabled ? undefined : '사용 중지'),
            )}
          </View>
          {unlistedCodes.length > 0 && (
            <>
              <Text style={authStyles.label}>현재 학생에게 표시되지 않는 과목</Text>
              <Text style={[styles.note, styles.sectionNote]}>
                숨겨졌거나 학교급이 바뀌어 지금은 표시되지 않는 지정이에요. 선택을 해제하고 저장하면
                지정이 삭제되고 다시 공개돼도 복원되지 않아요.
              </Text>
              <View style={styles.options}>
                {unlistedCodes.map((code) => renderOption(code, code))}
              </View>
            </>
          )}
        </>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={authStyles.error}>
          {error}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        disabled={!assignment || !changed || saving}
        onPress={() => void save()}
        style={[
          authStyles.primaryButton,
          (!assignment || !changed || saving) && authStyles.disabled,
        ]}
      >
        {saving ? (
          <ActivityIndicator accessibilityLabel="저장 중" color="#fff" />
        ) : (
          <Text style={authStyles.primaryButtonText}>저장</Text>
        )}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={saving}
        onPress={onCancel}
        style={authStyles.secondaryButton}
      >
        <Text style={authStyles.secondaryButtonText}>닫기</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  options: { gap: 8, marginBottom: 18 },
  option: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#cbd4cf',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  check: { color: '#39705d', fontSize: 18 },
  optionLabel: { flex: 1 },
  note: { color: '#7c8882', fontSize: 13, lineHeight: 19 },
  sectionNote: { marginBottom: 10 },
});
