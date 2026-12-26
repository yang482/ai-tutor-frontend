import { ApiError, type ParentSessionScope, type StudentProfile } from '@ai-tutor/api';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';

import { useAuth } from '@/features/auth/auth-context';

import { parentApi } from './parent-api';

const historyPageSize = 50;
const sessionPageSize = 30;
/** There is no live feed per student, so lists the parent watches are read again this often. */
const PARENT_REFRESH_INTERVAL = 15_000;

export const parentKeys = {
  students: (accountId?: string) => ['parent', 'students', accountId] as const,
  student: (studentId: string) => ['parent', 'student', studentId] as const,
  subjects: (studentId: string) => [...parentKeys.student(studentId), 'subjects'] as const,
  /** Without a scope this is the prefix of every session list of the student. */
  sessions: (studentId: string, scope?: ParentSessionScope) =>
    scope
      ? ([...parentKeys.student(studentId), 'sessions', scope] as const)
      : ([...parentKeys.student(studentId), 'sessions'] as const),
  session: (studentId: string, sessionId: string) =>
    [...parentKeys.student(studentId), 'session', sessionId] as const,
  history: (studentId: string, sessionId: string) =>
    [...parentKeys.session(studentId, sessionId), 'history'] as const,
  image: (studentId: string, sessionId: string, problemId: string) =>
    [...parentKeys.session(studentId, sessionId), 'image', problemId] as const,
  hints: (studentId: string, sessionId: string, problemId: string) =>
    [...parentKeys.session(studentId, sessionId), 'problems', problemId, 'hints'] as const,
};

/** Client errors are answers, not outages: retry only server and network failures. */
const retryServerErrors = (count: number, error: unknown) =>
  !(error instanceof ApiError && error.status < 500) && count < 1;

/**
 * Poll only while the screen is in front. In the background the query is paused anyway:
 * `refetchIntervalInBackground` is off and the focus manager follows the app state.
 */
function useFocusedRefreshInterval() {
  return useIsFocused() ? PARENT_REFRESH_INTERVAL : false;
}

export function useStudents() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: parentKeys.students(profile?.id),
    queryFn: ({ signal }) => parentApi.getStudents(signal),
    retry: retryServerErrors,
  });
}

export function useStudent(studentId: string) {
  const students = useStudents();
  return {
    ...students,
    student: students.data?.find((item: StudentProfile) => item.studentId === studentId),
  };
}

export function useStudentSubjects(studentId: string) {
  return useQuery({
    queryKey: parentKeys.subjects(studentId),
    queryFn: ({ signal }) => parentApi.getStudentSubjects(studentId, signal),
    retry: retryServerErrors,
  });
}

/** The student's in-progress sessions, one default-sized page: enough for a status line. */
export function useStudentActiveSessions(studentId: string) {
  const refetchInterval = useFocusedRefreshInterval();
  return useQuery({
    queryKey: parentKeys.sessions(studentId, 'active'),
    queryFn: ({ signal }) => parentApi.getSessions(studentId, 'active', 0, undefined, signal),
    refetchInterval,
    retry: retryServerErrors,
  });
}

/** The student's whole learning history, most recent first, one page at a time. */
export function useStudentSessionHistory(studentId: string) {
  const refetchInterval = useFocusedRefreshInterval();
  return useInfiniteQuery({
    queryKey: parentKeys.sessions(studentId, 'all'),
    queryFn: ({ pageParam, signal }) =>
      parentApi.getSessions(studentId, 'all', pageParam, sessionPageSize, signal),
    initialPageParam: 0,
    getNextPageParam: (lastPage, _pages, lastOffset) =>
      lastPage.length >= sessionPageSize ? lastOffset + sessionPageSize : undefined,
    // Activity reorders the list between pages; keep the first copy of a moved session.
    select: (data) => {
      const seen = new Set<string>();
      return data.pages.flat().filter((session) => !seen.has(session.id) && seen.add(session.id));
    },
    refetchInterval,
    retry: retryServerErrors,
  });
}

export function useStudentSession(studentId: string, sessionId: string) {
  return useQuery({
    queryKey: parentKeys.session(studentId, sessionId),
    queryFn: ({ signal }) => parentApi.getSession(studentId, sessionId, signal),
    retry: retryServerErrors,
  });
}

export function useStudentHistory(studentId: string, sessionId: string) {
  return useInfiniteQuery({
    queryKey: parentKeys.history(studentId, sessionId),
    queryFn: ({ pageParam, signal }) =>
      parentApi.getHistory(
        studentId,
        sessionId,
        0,
        historyPageSize,
        pageParam === null,
        pageParam,
        signal,
      ),
    initialPageParam: null as number | null,
    getNextPageParam: (lastPage) =>
      lastPage.length >= historyPageSize ? lastPage[0]?.messageId : undefined,
    retry: retryServerErrors,
  });
}

export function useStudentHints(studentId: string, sessionId: string, problemId: string | null) {
  return useQuery({
    queryKey: parentKeys.hints(studentId, sessionId, problemId ?? ''),
    queryFn: ({ signal }) => parentApi.getHints(studentId, sessionId, problemId!, signal),
    enabled: Boolean(problemId),
    retry: retryServerErrors,
  });
}

export function parentProblemImage(studentId: string, sessionId: string, problemId: string) {
  return {
    queryKey: parentKeys.image(studentId, sessionId, problemId),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      parentApi.getProblemImage(studentId, sessionId, problemId, signal),
  };
}
