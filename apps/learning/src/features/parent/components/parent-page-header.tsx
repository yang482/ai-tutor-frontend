import type { StudentSubjectAssignment } from '@ai-tutor/api';
import type { LearningSession } from '@ai-tutor/domain';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { learningHomeStyles as styles } from '@/features/learning/screens/learning-home-styles';

export const SUBJECT_DISABLED = '사용이 중지된 과목입니다.';
export const SUBJECT_UNASSIGNED = '지정 해제된 과목';

const stateLabels: Record<string, string> = {
  AWAITING_QUESTION: '질문을 기다리는 중',
  REVIEWING_PROBLEM: '문제 확인 중',
  SOLVING: '문제 풀이 중',
  COMPLETED: '문제 완료',
};

/**
 * The session's subject name. The session carries it; the
 * assignment's subjects cover a server that does not send it yet.
 */
export function subjectName(
  session: Pick<LearningSession, 'subjectCode' | 'subjectName'>,
  subjects?: StudentSubjectAssignment,
) {
  return (
    session.subjectName ??
    subjects?.eligibleSubjects.find((subject) => subject.code === session.subjectCode)?.name
  );
}

/**
 * Whether the parent has taken the subject off the student. `assignedSubjectCodes` keeps
 * hidden subjects too, so only an unassignment leaves a subject out.
 * Unknown until the assignment has loaded.
 */
export function isSubjectUnassigned(subjectCode: string, subjects?: StudentSubjectAssignment) {
  return !!subjects && !subjects.assignedSubjectCodes.includes(subjectCode);
}

/** "과목 · 상태" for a session, leaving out the name of subjects it cannot find. */
export function sessionCaption(
  session: Pick<LearningSession, 'subjectCode' | 'subjectName' | 'subjectEnabled' | 'state'>,
  subjects?: StudentSubjectAssignment,
) {
  const name = subjectName(session, subjects);
  const status =
    session.subjectEnabled === false
      ? SUBJECT_DISABLED
      : isSubjectUnassigned(session.subjectCode, subjects)
        ? SUBJECT_UNASSIGNED
        : (stateLabels[session.state] ?? '학습 중');
  return name ? `${name} · ${status}` : status;
}

export function ParentPageHeader({
  title,
  caption,
  backLabel,
  onBack,
  children,
}: {
  title: string;
  caption?: string;
  backLabel: string;
  onBack(): void;
  children?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityLabel={backLabel}
        accessibilityRole="button"
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
      >
        <MaterialIcons color="#39705d" name="arrow-back" size={24} />
      </Pressable>
      <View style={styles.headerTitle}>
        <Text accessibilityRole="header" numberOfLines={1} style={styles.chatSubject}>
          {title}
        </Text>
        {!!caption && (
          <Text accessibilityLiveRegion="polite" style={styles.state}>
            {caption}
          </Text>
        )}
      </View>
      {children}
    </View>
  );
}
