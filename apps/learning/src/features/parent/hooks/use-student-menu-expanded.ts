import { useSyncExternalStore } from 'react';

// Every screen draws its own student list, so which "관리" menus are open lives outside them.
let expanded: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function toggle(studentId: string) {
  const next = new Set(expanded);
  if (!next.delete(studentId)) {
    next.add(studentId);
  }
  expanded = next;
  listeners.forEach((listener) => listener());
}

/** Whether the student's "관리" menu is open in the student list, kept across screens. */
export function useStudentMenuExpanded(studentId: string) {
  const isExpanded = useSyncExternalStore(subscribe, () => expanded.has(studentId));
  return [isExpanded, () => toggle(studentId)] as const;
}
