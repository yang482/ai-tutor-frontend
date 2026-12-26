import type { Href } from 'expo-router';

export const STUDENTS_PATH = '/parent' as Href;

/** `ended` tells the learning history that the session the parent had open is gone. */
export function studentSessionsPath(studentId: string, ended = false) {
  const path = `/students/${encodeURIComponent(studentId)}/sessions`;
  return (ended ? `${path}?ended=1` : path) as Href;
}

/**
 * `fromStudents` marks a session opened straight from the student list, so going back
 * returns there instead of to the learning history.
 */
export function studentSessionPath(studentId: string, sessionId: string, fromStudents = false) {
  const path = `/students/${encodeURIComponent(studentId)}/sessions/${encodeURIComponent(sessionId)}`;
  return (fromStudents ? `${path}?from=students` : path) as Href;
}
