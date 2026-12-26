import { ApiError, type AdminSubject, type SchoolLevel } from '@ai-tutor/api';
import { WebWorkspaceColumns } from '@ai-tutor/ui';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { authStyles } from '@/features/auth/auth-styles';

import { useSaveSubject, useSubjects } from '../api/subject-queries';

const schoolLevels: { value: SchoolLevel; label: string }[] = [
  { value: 'ELEMENTARY', label: '초등학교' },
  { value: 'MIDDLE', label: '중학교' },
  { value: 'HIGH', label: '고등학교' },
];

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      return '이미 존재하는 과목 코드입니다.';
    }
    if (error.status === 400) {
      return '과목 정보의 입력값을 확인해 주세요.';
    }
  }
  return fallback;
}

export function SubjectCatalog() {
  const subjects = useSubjects();
  const saveSubject = useSaveSubject();
  const saving = saveSubject.isPending;
  const [editor, setEditor] = useState<{
    subject: AdminSubject;
    original?: AdminSubject;
    displayOrder: string;
  } | null>(null);
  const [validationError, setValidationError] = useState('');
  const saveError =
    validationError ||
    (saveSubject.isError ? errorMessage(saveSubject.error, '과목을 저장하지 못했습니다.') : '');

  const edit = (subject?: AdminSubject) => {
    setValidationError('');
    saveSubject.reset();
    setEditor({
      original: subject,
      displayOrder: String(subject?.displayOrder ?? 0),
      subject: subject ?? {
        subjectCode: '',
        name: '',
        visible: true,
        enabled: true,
        displayOrder: 0,
        schoolLevels: [],
      },
    });
  };

  const updateField = (change: Partial<AdminSubject>) =>
    setEditor((current) => current && { ...current, subject: { ...current.subject, ...change } });

  function save() {
    if (!editor || saving) {
      return;
    }
    const { subjectCode, name, ...fields } = editor.subject;
    const displayOrder = Number(editor.displayOrder);
    if (!/^[a-z][a-z0-9_]{0,31}$/.test(subjectCode)) {
      setValidationError(
        '과목 코드는 소문자로 시작하는 1~32자의 영문 소문자, 숫자, 밑줄이어야 합니다.',
      );
      return;
    }
    const cleanedName = name.trim().replace(/\s+/g, ' ');
    if (
      !cleanedName ||
      [...cleanedName].length > 80 ||
      !/^\d+$/.test(editor.displayOrder) ||
      displayOrder > 2_147_483_647
    ) {
      setValidationError('과목명은 1~80자, 표시 순서는 0 이상의 정수로 입력해 주세요.');
      return;
    }
    setValidationError('');
    const values = { ...fields, name: cleanedName, displayOrder };
    const original = editor.original;
    const changes = original && {
      ...(original.name !== values.name && { name: values.name }),
      ...(original.visible !== values.visible && { visible: values.visible }),
      ...(original.enabled !== values.enabled && { enabled: values.enabled }),
      ...(original.displayOrder !== values.displayOrder && { displayOrder: values.displayOrder }),
      ...(original.schoolLevels.length !== values.schoolLevels.length ||
      original.schoolLevels.some((level) => !values.schoolLevels.includes(level))
        ? { schoolLevels: values.schoolLevels }
        : {}),
    };

    saveSubject.mutate(
      changes ? { subjectCode, changes } : { subject: { ...values, subjectCode } },
      { onSuccess: () => setEditor(null) },
    );
  }

  const subject = editor?.subject;
  return (
    <WebWorkspaceColumns
      compactHideSidebar={Boolean(editor)}
      sidebar={
        <>
          <Text accessibilityRole="header" style={styles.heading}>
            과목 목록
          </Text>
          {(subjects.isPending || (subjects.isError && subjects.isFetching)) && (
            <ActivityIndicator color="#39705d" />
          )}
          {subjects.isError && !subjects.isFetching && (
            <>
              <Text accessibilityRole="alert" style={authStyles.error}>
                과목 목록을 불러오지 못했습니다.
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
          {subjects.data?.map((item) => (
            <Pressable
              key={item.subjectCode}
              accessibilityRole="button"
              accessibilityLabel={`${item.name} 수정`}
              disabled={saving}
              onPress={() => edit(item)}
              accessibilityState={{
                selected: editor?.original?.subjectCode === item.subjectCode,
              }}
              style={[
                styles.row,
                editor?.original?.subjectCode === item.subjectCode && styles.selected,
              ]}
            >
              <Text style={authStyles.label}>
                {item.name} ({item.subjectCode})
              </Text>
              <Text>
                {item.visible ? '표시' : '숨김'} · {item.enabled ? '학습 가능' : '사용 중지'}
              </Text>
            </Pressable>
          ))}
          {subjects.data && (
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => edit()}
              style={[authStyles.primaryButton, saving && authStyles.disabled]}
            >
              <Text style={authStyles.primaryButtonText}>새 과목</Text>
            </Pressable>
          )}
        </>
      }
    >
      {subject && editor ? (
        <View style={authStyles.card}>
          <Text accessibilityRole="header" style={styles.heading}>
            {!editor.original ? '과목 등록' : `${subject.name} 수정`}
          </Text>
          <Text style={authStyles.label}>과목 코드</Text>
          <TextInput
            accessibilityLabel="과목 코드"
            autoCapitalize="none"
            editable={!editor.original && !saving}
            onChangeText={(subjectCode) => updateField({ subjectCode })}
            style={authStyles.input}
            value={subject.subjectCode}
          />
          <Text style={authStyles.label}>과목명</Text>
          <TextInput
            accessibilityLabel="과목명"
            editable={!saving}
            onChangeText={(name) => updateField({ name })}
            style={authStyles.input}
            value={subject.name}
          />
          <Text style={authStyles.label}>표시 순서</Text>
          <TextInput
            accessibilityLabel="표시 순서"
            editable={!saving}
            keyboardType="number-pad"
            onChangeText={(displayOrder) =>
              setEditor((current) => current && { ...current, displayOrder })
            }
            style={authStyles.input}
            value={editor.displayOrder}
          />
          <View style={styles.option}>
            <Text>과목 선택 화면에 표시</Text>
            <Switch
              accessibilityLabel="과목 선택 화면에 표시"
              disabled={saving}
              onValueChange={(visible) => updateField({ visible })}
              value={subject.visible}
            />
          </View>
          <View style={styles.option}>
            <Text>학습 허용</Text>
            <Switch
              accessibilityLabel="학습 허용"
              disabled={saving}
              onValueChange={(enabled) => updateField({ enabled })}
              value={subject.enabled}
            />
          </View>
          <Text style={authStyles.label}>적용 학교급</Text>
          {schoolLevels.map(({ value, label }) => (
            <View key={value} style={styles.option}>
              <Text>{label}</Text>
              <Switch
                accessibilityLabel={label}
                disabled={saving}
                value={subject.schoolLevels.includes(value)}
                onValueChange={(selected) =>
                  updateField({
                    schoolLevels: selected
                      ? [...subject.schoolLevels, value]
                      : subject.schoolLevels.filter((level) => level !== value),
                  })
                }
              />
            </View>
          ))}
          {saveError ? (
            <Text accessibilityRole="alert" style={authStyles.error}>
              {saveError}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={save}
            style={authStyles.primaryButton}
          >
            <Text style={authStyles.primaryButtonText}>{saving ? '저장 중…' : '저장'}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => setEditor(null)}
            style={authStyles.secondaryButton}
          >
            <Text style={authStyles.secondaryButtonText}>취소</Text>
          </Pressable>
        </View>
      ) : (
        <View style={authStyles.card}>
          <Text accessibilityRole="header" style={styles.heading}>
            과목 관리
          </Text>
          <Text style={authStyles.description}>과목을 선택하거나 새 과목을 등록하세요.</Text>
        </View>
      )}
    </WebWorkspaceColumns>
  );
}

const styles = StyleSheet.create({
  heading: {
    color: '#17231f',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 12,
  },
  row: { borderBottomWidth: 1, borderColor: '#cbd4cf', padding: 12 },
  selected: { backgroundColor: '#d8e9df' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
});
