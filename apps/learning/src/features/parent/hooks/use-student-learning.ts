import type { StudentSubjectAssignment } from '@ai-tutor/api';
import type { LearningSession } from '@ai-tutor/domain';
import { type Href, router } from 'expo-router';

import { useStudentActiveSessions, useStudentSubjects } from '../api/parent-queries';
import { isSubjectUnassigned, subjectName } from '../components/parent-page-header';
import { studentSessionPath, studentSessionsPath } from '../parent-routes';

/**
 * "학습 중 · 수학 1개, 기타 1개", counting subjects whose name is unknown without one.
 * Sessions of unassigned subjects cannot go on, so they are counted apart.
 */
export function learningStatus(sessions: LearningSession[], subjects?: StudentSubjectAssignment) {
  const unassigned = sessions.filter((session) =>
    isSubjectUnassigned(session.subjectCode, subjects),
  ).length;
  const suffix = unassigned ? ` · 지정 해제된 과목 ${unassigned}개` : '';
  const learning = sessions.filter(
    (session) => !isSubjectUnassigned(session.subjectCode, subjects),
  );
  return learningCounts(learning, subjects) + suffix;
}

function learningCounts(sessions: LearningSession[], subjects?: StudentSubjectAssignment) {
  if (sessions.length === 0) {
    return '학습 중인 세션 없음';
  }
  const named = new Map<string, number>();
  let unnamed = 0;
  for (const session of sessions) {
    const name = subjectName(session, subjects);
    if (name) {
      named.set(name, (named.get(name) ?? 0) + 1);
    } else {
      unnamed += 1;
    }
  }
  const counts = [...named].map(([name, count]) => `${name} ${count}개`).join(', ');
  if (!counts) {
    return `학습 중 · ${unnamed}개`;
  }
  return unnamed ? `학습 중 · ${counts} 외 ${unnamed}개` : `학습 중 · ${counts}`;
}

/**
 * What the student is learning now, and how to open it: the session itself when only one
 * is in progress, otherwise the learning history.
 */
export function useStudentLearning(studentId: string) {
  const active = useStudentActiveSessions(studentId);
  const subjects = useStudentSubjects(studentId);
  const sessions = active.data;

  const learning = sessions?.filter(
    (session) => !isSubjectUnassigned(session.subjectCode, subjects.data),
  );
  const status = sessions
    ? learningStatus(sessions, subjects.data)
    : active.isError
      ? '학습 상태를 불러오지 못했어요'
      : '학습 상태 확인 중…';

  /** `replace` swaps the open student's screen instead of stacking another on it. */
  function go(href: Href, replace: boolean) {
    if (replace) {
      router.replace(href);
    } else {
      router.push(href);
    }
  }

  function open({ replace = false } = {}) {
    const only = sessions?.length === 1 ? sessions[0] : undefined;
    go(
      only ? studentSessionPath(studentId, only.id, true) : studentSessionsPath(studentId),
      replace,
    );
  }

  function openHistory({ replace = false } = {}) {
    go(studentSessionsPath(studentId), replace);
  }

  return { status, isLearning: !!learning?.length, open, openHistory };
}
