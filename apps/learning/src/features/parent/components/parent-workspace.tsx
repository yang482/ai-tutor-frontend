import type { StudentProfile } from '@ai-tutor/api';
import { WebWorkspaceColumns, WebWorkspaceHeader } from '@ai-tutor/ui';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { authStyles } from '@/features/auth/auth-styles';

import { studentErrorMessage } from '../api/parent-api';
import { useStudents } from '../api/parent-queries';
import { type StudentFormRequest, useStudentForms } from '../hooks/use-student-forms';
import { useStudentLearning } from '../hooks/use-student-learning';
import { useStudentMenuExpanded } from '../hooks/use-student-menu-expanded';
import { ParentAccountActions } from './parent-account-actions';
import { ParentToast } from './parent-toast';
import { StudentActions } from './student-actions';
import { StudentLearningStatus } from './student-learning-status';

/** A student in the list: the card opens the learning, its actions sit beneath. */
function StudentListItem({
  student,
  selected,
  replace,
  openForm,
  closeForm,
}: {
  student: StudentProfile;
  selected: boolean;
  replace: boolean;
  openForm(form: StudentFormRequest): void;
  /** Leaving for a screen drops the open form, so coming back does not find it. */
  closeForm(): void;
}) {
  const { status, isLearning, open, openHistory } = useStudentLearning(student.studentId);
  const manageMenu = useStudentMenuExpanded(student.studentId);
  return (
    <View style={[styles.listItem, selected && styles.selected]}>
      <Pressable
        accessibilityLabel={`${student.nickname} 학습 보기, ${status}`}
        accessibilityRole="link"
        accessibilityState={{ selected }}
        onPress={() => {
          closeForm();
          open({ replace });
        }}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Text style={styles.name}>{student.nickname}</Text>
        <Text style={styles.details}>{student.loginId}</Text>
        <StudentLearningStatus isLearning={isLearning} status={status} />
      </Pressable>
      <StudentActions
        manageMenu={manageMenu}
        tree
        onHistory={() => {
          closeForm();
          openHistory({ replace });
        }}
        openForm={openForm}
        student={student}
      />
    </View>
  );
}

/**
 * The parent's web workspace: account menu on top, the students on the left, and the open
 * screen (student management, a learning history or a session) on the right. Student forms
 * open in the right column over the screen.
 */
export function ParentWorkspace({
  studentId,
  scrollMain = true,
  children,
}: {
  /** The student whose screen is open; picking another student swaps the screen. */
  studentId?: string;
  scrollMain?: boolean;
  children: ReactNode;
}) {
  const students = useStudents();
  const { form, openForm, closeForm, formView, notice } = useStudentForms({
    keepOpenOnSave: true,
  });

  return (
    <SafeAreaView style={authStyles.page}>
      <WebWorkspaceHeader title="학부모" actions={<ParentAccountActions inline />} />
      <WebWorkspaceColumns
        compactHideSidebar={Boolean(form)}
        scrollMain={scrollMain || Boolean(form)}
        sidebar={
          <>
            <Text accessibilityRole="header" style={styles.name}>
              학생 목록
            </Text>
            {students.isPending && (
              <ActivityIndicator accessibilityLabel="학생 목록을 불러오는 중" color="#39705d" />
            )}
            {students.isError && (
              <View style={styles.listStatus}>
                <Text accessibilityRole="alert" style={authStyles.error}>
                  {studentErrorMessage(students.error)}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void students.refetch()}
                  style={authStyles.secondaryButton}
                >
                  <Text style={authStyles.secondaryButtonText}>다시 불러오기</Text>
                </Pressable>
              </View>
            )}
            {students.data?.length === 0 && (
              <Text style={authStyles.description}>등록된 학생이 없어요.</Text>
            )}
            {students.data?.map((student) => (
              <StudentListItem
                key={student.studentId}
                closeForm={closeForm}
                openForm={openForm}
                replace={studentId !== undefined}
                selected={student.studentId === studentId}
                student={student}
              />
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() => openForm({ mode: 'create' })}
              style={authStyles.primaryButton}
            >
              <Text style={authStyles.primaryButtonText}>학생 등록</Text>
            </Pressable>
          </>
        }
      >
        {form ? <View style={[authStyles.card, styles.card]}>{formView}</View> : children}
      </WebWorkspaceColumns>
      {/* Floats over the page, so nothing moves when it appears. */}
      <ParentToast message={notice} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  listItem: { borderBottomWidth: 1, borderColor: '#cbd4cf', padding: 12 },
  selected: { backgroundColor: '#d8e9df' },
  pressed: { opacity: 0.7 },
  listStatus: { gap: 8, paddingVertical: 8 },
  card: { maxWidth: 620, gap: 10 },
  name: { color: '#17231f', fontSize: 18, fontWeight: '700' },
  details: { color: '#68756f', marginTop: 4 },
});
