import type { StudentProfile } from '@ai-tutor/api';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { useAuth } from '@/features/auth/auth-context';
import { learningAuthSession } from '@/shared/auth-session';

import { parentKeys } from '../api/parent-queries';
import { StudentForm } from '../components/student-form';
import { StudentSubjectsForm } from '../components/student-subjects-form';

export type StudentFormRequest =
  { mode: 'create' } | { mode: 'edit' | 'reset' | 'subjects'; student: StudentProfile };

/** How long "저장했어요" stays when it floats over the workspace. */
const SAVED_NOTICE_MS = 4000;

/**
 * The open student form, if any, and the notice left by the last one that was saved.
 * Opening another form or closing this one drops unsaved changes without asking.
 * With `keepOpenOnSave` a saved form stays open and the notice fades after a moment; a new
 * student's registration turns into that student's edit form, so it cannot be sent twice.
 */
export function useStudentForms({ keepOpenOnSave = false } = {}) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = parentKeys.students(profile?.id);
  const [open, setOpen] = useState<{ request: StudentFormRequest; id: number } | null>(null);
  const [notice, setNotice] = useState('');
  // Mirrors `open`, so a save that finishes later can tell whether its form is still open.
  const openId = useRef<number | null>(null);
  const lastId = useRef(0);
  const form = open?.request ?? null;

  function openForm(request: StudentFormRequest) {
    lastId.current += 1;
    openId.current = lastId.current;
    setNotice('');
    setOpen({ request, id: lastId.current });
  }

  function closeForm() {
    openId.current = null;
    setOpen(null);
  }

  // Beside a form that stays open the notice is only a confirmation, so it fades out.
  useEffect(() => {
    if (!notice || !keepOpenOnSave) {
      return;
    }
    const timer = setTimeout(() => setNotice(''), SAVED_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [keepOpenOnSave, notice]);

  /** A form left for another one still saves, but changes nothing on screen. */
  function finish(id: number, message: string, created?: StudentProfile) {
    if (openId.current !== id) {
      return;
    }
    if (!keepOpenOnSave) {
      closeForm();
    } else if (created) {
      openForm({ mode: 'edit', student: created });
    }
    setNotice(message);
  }

  async function applySaved(id: number, version: number, student?: StudentProfile) {
    if (version !== learningAuthSession.getSessionVersion()) {
      return;
    }
    if (student) {
      await queryClient.cancelQueries({ queryKey });
      if (version === learningAuthSession.getSessionVersion()) {
        queryClient.setQueryData<StudentProfile[]>(queryKey, (current) => {
          const items = current ?? [];
          return items.some(({ studentId }) => studentId === student.studentId)
            ? items.map((item) => (item.studentId === student.studentId ? student : item))
            : [...items, student];
        });
        void queryClient.invalidateQueries({ queryKey });
        // A school level change alters which subjects apply and which sessions are visible.
        void queryClient.invalidateQueries({ queryKey: parentKeys.student(student.studentId) });
      }
    }
    const created = student && open?.request.mode === 'create' ? student : undefined;
    finish(
      id,
      created
        ? '학생을 등록했어요.'
        : student
          ? '학생 정보를 저장했어요.'
          : '비밀번호를 재설정했어요.',
      created,
    );
  }

  const onMissing = () => void queryClient.invalidateQueries({ queryKey });
  // Keyed by the opening, so switching students starts from a fresh form.
  const formView =
    open?.request.mode === 'subjects' ? (
      <StudentSubjectsForm
        key={open.id}
        student={open.request.student}
        onCancel={closeForm}
        onSaved={() => finish(open.id, '학습 과목을 저장했어요.')}
        onMissing={onMissing}
      />
    ) : open ? (
      <StudentForm
        key={open.id}
        student={'student' in open.request ? open.request.student : undefined}
        reset={open.request.mode === 'reset'}
        onCancel={closeForm}
        onSave={(version, student) => applySaved(open.id, version, student)}
        onMissing={onMissing}
      />
    ) : null;
  const noticeView = notice ? (
    <Text accessibilityLiveRegion="polite" style={styles.notice}>
      {notice}
    </Text>
  ) : null;

  return { form, openForm, closeForm, formView, notice, noticeView };
}

const styles = StyleSheet.create({
  notice: { color: '#285846', marginTop: 10 },
});
