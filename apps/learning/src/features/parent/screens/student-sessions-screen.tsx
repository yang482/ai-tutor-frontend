import type { StudentSubjectAssignment } from '@ai-tutor/api';
import type { LearningSession } from '@ai-tutor/domain';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { learningHomeStyles } from '@/features/learning/screens/learning-home-styles';

import { studentErrorMessage } from '../api/parent-api';
import { useStudent, useStudentSessionHistory, useStudentSubjects } from '../api/parent-queries';
import {
  isSubjectUnassigned,
  ParentPageHeader,
  SUBJECT_UNASSIGNED,
  subjectName,
} from '../components/parent-page-header';
import { ParentScreenFrame } from '../components/parent-screen-frame';
import { STUDENTS_PATH, studentSessionPath } from '../parent-routes';

/** Back to student management, however many of the student's screens are stacked on it. */
export function backToStudents() {
  router.dismissTo(STUDENTS_PATH);
}

type SessionStatus = 'active' | 'completed' | 'disabled' | 'unassigned';

const statusLabels: Record<SessionStatus, string> = {
  active: '진행 중',
  completed: '문제 완료',
  disabled: '사용 중지된 과목',
  unassigned: SUBJECT_UNASSIGNED,
};

function sessionStatus(
  session: LearningSession,
  subjects?: StudentSubjectAssignment,
): SessionStatus {
  if (session.subjectEnabled === false) {
    return 'disabled';
  }
  if (isSubjectUnassigned(session.subjectCode, subjects)) {
    return 'unassigned';
  }
  return session.state === 'COMPLETED' ? 'completed' : 'active';
}

/** "12월 15일" in the device's time zone, with the year when it is not this year. */
function learningDate(isoTime: string | null, now = new Date()) {
  if (!isoTime) {
    return undefined;
  }
  const date = new Date(isoTime);
  if (Number.isNaN(date.getTime())) {
    return undefined;
  }
  const day = `${date.getMonth() + 1}월 ${date.getDate()}일`;
  return date.getFullYear() === now.getFullYear() ? day : `${date.getFullYear()}년 ${day}`;
}

/** A student's learning history, in-progress and finished, opened read-only by the parent. */
export function StudentSessionsScreen() {
  const { studentId, ended } = useLocalSearchParams<{ studentId: string; ended?: string }>();
  const { student } = useStudent(studentId);
  const sessions = useStudentSessionHistory(studentId);
  const subjects = useStudentSubjects(studentId);
  const { refetch } = sessions;

  // Coming back from a session may follow a change made meanwhile.
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  return (
    <ParentScreenFrame studentId={studentId}>
      <ParentPageHeader
        backLabel="학생 관리로 돌아가기"
        caption={student ? `${student.nickname} (${student.loginId})` : undefined}
        onBack={backToStudents}
        title="학습 내역"
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            onRefresh={() => void refetch()}
            refreshing={sessions.isRefetching}
            tintColor="#39705d"
          />
        }
      >
        {ended === '1' && (
          <Text accessibilityLiveRegion="polite" style={styles.notice}>
            볼 수 없는 학습이에요. 삭제됐거나 더 이상 열람할 수 없어요.
          </Text>
        )}
        {sessions.isPending && <ActivityIndicator color="#39705d" style={styles.loading} />}
        {sessions.isError && (
          <Pressable accessibilityRole="button" onPress={() => void refetch()}>
            <Text style={learningHomeStyles.error}>
              {studentErrorMessage(sessions.error)} 다시 시도
            </Text>
          </Pressable>
        )}
        {sessions.data?.length === 0 && (
          <Text style={learningHomeStyles.empty}>아직 학습 내역이 없어요.</Text>
        )}
        {sessions.data?.map((session) => {
          const status = sessionStatus(session, subjects.data);
          const details = [
            subjectName(session, subjects.data),
            learningDate(session.lastActivityAt),
          ].filter(Boolean);
          return (
            <Pressable
              key={session.id}
              accessibilityRole="link"
              onPress={() => router.push(studentSessionPath(studentId, session.id))}
              style={({ pressed }) => [
                styles.row,
                status === 'active' && styles.activeRow,
                pressed && learningHomeStyles.pressedRow,
              ]}
            >
              <View style={learningHomeStyles.sessionLabel}>
                <Text numberOfLines={1} style={styles.title}>
                  {session.title || '새 학습 세션'}
                </Text>
                {details.length > 0 && (
                  <Text style={learningHomeStyles.state}>{details.join(' · ')}</Text>
                )}
              </View>
              <Text style={[styles.badge, badgeStyles[status]]}>{statusLabels[status]}</Text>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          );
        })}
        {sessions.hasNextPage && (
          <Pressable
            accessibilityRole="button"
            disabled={sessions.isFetchingNextPage}
            onPress={() => void sessions.fetchNextPage()}
            style={({ pressed }) => [
              learningHomeStyles.loadEarlierButton,
              sessions.isFetchingNextPage && learningHomeStyles.disabled,
              pressed && learningHomeStyles.pressed,
            ]}
          >
            {sessions.isFetchingNextPage ? (
              <ActivityIndicator color="#39705d" size="small" />
            ) : (
              <Text style={learningHomeStyles.loadEarlierText}>더 보기</Text>
            )}
          </Pressable>
        )}
      </ScrollView>
    </ParentScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 16, gap: 8 },
  loading: { margin: 24 },
  notice: {
    color: '#285846',
    backgroundColor: '#e3f0e8',
    borderRadius: 12,
    padding: 12,
    lineHeight: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    backgroundColor: '#fff',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#ccd5d0',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  activeRow: { borderWidth: 1.5, borderColor: '#39705d', backgroundColor: '#f1f8f4' },
  title: { color: '#26342f', fontSize: 16, fontWeight: '700' },
  badge: {
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginLeft: 8,
    fontSize: 12,
    fontWeight: '700',
  },
  chevron: { color: '#839089', fontSize: 24, marginLeft: 8 },
});

const badgeStyles = StyleSheet.create({
  active: { color: '#fff', backgroundColor: '#39705d' },
  completed: { color: '#52675e', backgroundColor: '#e8eee9' },
  disabled: { color: '#8a5a12', backgroundColor: '#f6ead3' },
  unassigned: { color: '#8a5a12', backgroundColor: '#f6ead3' },
});
