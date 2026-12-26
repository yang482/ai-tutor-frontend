import type { StudentProfile } from '@ai-tutor/api';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/auth-context';
import { authStyles } from '@/features/auth/auth-styles';

import { studentErrorMessage } from '../api/parent-api';
import { useStudents } from '../api/parent-queries';
import { ParentAccountActions } from '../components/parent-account-actions';
import { ParentWorkspace } from '../components/parent-workspace';
import { StudentActions } from '../components/student-actions';
import { schoolLevels } from '../components/student-form';
import { StudentLearningStatus } from '../components/student-learning-status';
import { type StudentFormRequest, useStudentForms } from '../hooks/use-student-forms';
import { useStudentLearning } from '../hooks/use-student-learning';

/** A student card: pressing it opens what the student is learning. */
function StudentCard({
  student,
  openForm,
}: {
  student: StudentProfile;
  openForm(form: StudentFormRequest): void;
}) {
  const { status, isLearning, open, openHistory } = useStudentLearning(student.studentId);
  return (
    <View style={styles.student}>
      <Pressable
        accessibilityLabel={`${student.nickname} 학습 보기, ${status}`}
        accessibilityRole="link"
        onPress={() => open()}
        style={({ pressed }) => [styles.cardBody, pressed && styles.pressed]}
      >
        <Text style={styles.name}>{student.nickname}</Text>
        <Text style={styles.details}>
          {student.loginId} · {schoolLevels[student.schoolLevel].label} {student.grade}
          학년
        </Text>
        <StudentLearningStatus isLearning={isLearning} status={status} />
      </Pressable>
      <StudentActions onHistory={() => openHistory()} openForm={openForm} student={student} />
    </View>
  );
}

export function StudentManagementScreen() {
  if (Platform.OS === 'web') {
    return (
      <ParentWorkspace>
        <View style={[authStyles.card, styles.card]}>
          <Text accessibilityRole="header" style={styles.name}>
            학생 관리
          </Text>
          <Text style={styles.details}>
            학생을 고르면 학습 내역이 열려요. 학습 중인 세션이 하나뿐이면 그 세션이 바로 열려요.
          </Text>
        </View>
      </ParentWorkspace>
    );
  }
  return <NativeStudentManagement />;
}

function NativeStudentManagement() {
  const { profile } = useAuth();
  const students = useStudents();
  const { form, openForm, formView, noticeView } = useStudentForms();

  return (
    <SafeAreaView style={authStyles.page}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={[authStyles.card, styles.card]}>
          <Text style={authStyles.brand}>AI 튜터</Text>
          {form ? (
            formView
          ) : (
            <>
              <Text accessibilityRole="header" style={authStyles.title}>
                학생 관리
              </Text>
              <Text style={authStyles.description}>{profile?.nickname}님의 학생 계정</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => openForm({ mode: 'create' })}
                style={authStyles.primaryButton}
              >
                <Text style={authStyles.primaryButtonText}>학생 등록</Text>
              </Pressable>
              {noticeView}
              {students.isPending && (
                <ActivityIndicator accessibilityLabel="학생 목록을 불러오는 중" color="#39705d" />
              )}
              {students.isError && (
                <View style={styles.student}>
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
                <StudentCard key={student.studentId} openForm={openForm} student={student} />
              ))}
              <View style={styles.actions}>
                <ParentAccountActions />
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { alignItems: 'center', padding: 20 },
  card: { maxWidth: 620, gap: 10 },
  student: { borderTopWidth: 1, borderTopColor: '#dce5df', paddingTop: 16 },
  cardBody: { paddingBottom: 4 },
  pressed: { opacity: 0.7 },
  name: { color: '#17231f', fontSize: 18, fontWeight: '700' },
  details: { color: '#68756f', marginTop: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
});
