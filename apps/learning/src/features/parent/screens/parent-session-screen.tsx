import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { isApiError } from '@ai-tutor/api';
import type { LearningSessionView } from '@ai-tutor/domain';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  ChatTimeline,
  type ChatTimelineHandle,
} from '@/features/learning/components/chat-timeline';
import { ComposerInput } from '@/features/learning/components/composer-input';
import { MessageBubble } from '@/features/learning/components/message-bubble';
import { TutorAnswer } from '@/features/learning/components/tutor-answer';
import { useSessionUpdates } from '@/features/learning/hooks/use-session-updates';
import { chatKeyboardBehavior } from '@/features/learning/platform/learning-home-platform';
import { learningHomeStyles as styles } from '@/features/learning/screens/learning-home-styles';
import { mergeHistoryItems, timelineMessages } from '@/features/learning/timeline';

import { parentApi } from '../api/parent-api';
import {
  parentKeys,
  parentProblemImage,
  useStudentHints,
  useStudentHistory,
  useStudentSession,
  useStudent,
  useStudentSubjects,
} from '../api/parent-queries';
import { ParentPageHeader, sessionCaption } from '../components/parent-page-header';
import { ParentScreenFrame } from '../components/parent-screen-frame';
import { STUDENTS_PATH, studentSessionsPath } from '../parent-routes';

const MAX_MESSAGE_LENGTH = 4000;

function sendErrorMessage(error: unknown) {
  if (isApiError(error, 400)) {
    return '메시지는 1~4,000자로 입력해 주세요.';
  }
  if (isApiError(error, 409, 'SUBJECT_DISABLED')) {
    return '사용이 중지된 과목이라 메시지를 보낼 수 없어요.';
  }
  return '메시지를 보내지 못했어요. 작성한 내용은 그대로 보관했어요.';
}

/**
 * A student's session as the parent sees it, in progress or finished: the timeline follows
 * the student live, and the parent can only add text messages. Problem, photo, voice, completion, rename and delete controls are left out on
 * purpose.
 */
export function ParentSessionScreen() {
  const { studentId, sessionId, from } = useLocalSearchParams<{
    studentId: string;
    sessionId: string;
    from?: string;
  }>();
  // Opened straight from the student list, so back returns there.
  const fromStudents = from === 'students';
  const queryClient = useQueryClient();
  const detail = useStudentSession(studentId, sessionId);
  const history = useStudentHistory(studentId, sessionId);
  const subjects = useStudentSubjects(studentId);
  const { student } = useStudent(studentId);
  const [showHints, setShowHints] = useState(false);
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const timelineRef = useRef<ChatTimelineHandle>(null);
  const closed = useRef(false);

  const session = detail.data?.session;
  const problem = detail.data?.problem ?? null;
  const hints = useStudentHints(studentId, sessionId, showHints ? (problem?.id ?? null) : null);
  const messages = timelineMessages(history.data);
  const isSubjectDisabled = session?.subjectEnabled === false;
  const isCompleted = session?.state === 'COMPLETED';
  const listPath = studentSessionsPath(studentId);

  /** The session was deleted or can no longer be seen: go back to the list and say so. */
  const close = useCallback(() => {
    if (closed.current) {
      return;
    }
    closed.current = true;
    void queryClient.invalidateQueries({ queryKey: parentKeys.sessions(studentId) });
    router.replace(studentSessionsPath(studentId, true));
  }, [queryClient, studentId]);

  useSessionUpdates(
    {
      sessionId,
      path: parentApi.updatesPath(studentId, sessionId),
      sessionKey: parentKeys.session(studentId, sessionId),
      historyKey: parentKeys.history(studentId, sessionId),
      relatedKeys: [parentKeys.sessions(studentId)],
    },
    close,
  );

  const gone = isApiError(detail.error, 404) || isApiError(history.error, 404);
  useEffect(() => {
    if (gone) {
      close();
    }
  }, [close, gone]);

  const setSubjectDisabled = () => {
    queryClient.setQueryData<LearningSessionView>(
      parentKeys.session(studentId, sessionId),
      (current) =>
        current && { ...current, session: { ...current.session, subjectEnabled: false } },
    );
    void queryClient.invalidateQueries({ queryKey: parentKeys.session(studentId, sessionId) });
    void queryClient.invalidateQueries({ queryKey: parentKeys.sessions(studentId) });
  };

  const send = useMutation({
    mutationFn: (text: string) => parentApi.sendMessage(studentId, sessionId, text),
    // The same message also arrives as a live update; merging by ID shows it once.
    onSuccess: (message) =>
      mergeHistoryItems(queryClient, parentKeys.history(studentId, sessionId), [message]),
  });

  const submit = async () => {
    const text = draft.trim();
    if (!text || send.isPending || isSubjectDisabled) {
      return;
    }
    setSendError('');
    timelineRef.current?.scrollToLatest();
    try {
      await send.mutateAsync(text);
      setDraft((current) => (current === draft ? '' : current));
    } catch (error) {
      if (isApiError(error, 404)) {
        close();
        return;
      }
      if (isApiError(error, 409, 'SUBJECT_DISABLED')) {
        setSubjectDisabled();
      }
      setSendError(sendErrorMessage(error));
    }
  };

  const lockNotice = isSubjectDisabled
    ? '사용이 중지된 과목이에요. 학습은 계속 볼 수 있지만 메시지는 보낼 수 없어요.'
    : undefined;
  const placeholder = isCompleted
    ? '학생에게 추가 설명을 남겨 보세요'
    : '학생에게 힌트를 보내 보세요';
  const canSend = !!draft.trim() && !send.isPending && !isSubjectDisabled && !!session;

  return (
    <ParentScreenFrame studentId={studentId}>
      <KeyboardAvoidingView behavior={chatKeyboardBehavior} style={styles.chat}>
        <ParentPageHeader
          backLabel={fromStudents ? '학생 관리로 돌아가기' : '학습 내역으로 돌아가기'}
          caption={session ? sessionCaption(session, subjects.data) : undefined}
          onBack={() =>
            fromStudents
              ? router.dismissTo(STUDENTS_PATH)
              : router.canGoBack()
                ? router.back()
                : router.replace(listPath)
          }
          title={session?.title || '학습 세션'}
        >
          {fromStudents && (
            <Pressable
              accessibilityLabel={`${student?.nickname ?? '학생'} 학습 내역 보기`}
              accessibilityRole="link"
              onPress={() => router.push(listPath)}
              style={({ pressed }) => [local.historyLink, pressed && styles.pressed]}
            >
              <Text style={styles.loadEarlierText}>학습 내역</Text>
            </Pressable>
          )}
        </ParentPageHeader>
        {problem && (
          <View style={local.hintPanel}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showHints }}
              onPress={() => setShowHints((current) => !current)}
            >
              <Text style={styles.loadEarlierText}>
                {showHints ? '▾' : '▸'} 현재 문제 힌트 {problem.hintCount}개
              </Text>
            </Pressable>
            {showHints && (
              <ScrollView style={local.hints} contentContainerStyle={local.hintsContent}>
                {hints.isPending && <ActivityIndicator color="#39705d" />}
                {hints.isError && <Text style={styles.voiceStatus}>힌트를 불러오지 못했어요.</Text>}
                {hints.data?.length === 0 && (
                  <Text style={styles.voiceStatus}>아직 받은 힌트가 없어요.</Text>
                )}
                {hints.data?.map((hint) => (
                  <View key={hint.number} style={local.hint}>
                    <Text style={styles.state}>힌트 {hint.number}</Text>
                    <TutorAnswer content={hint.content} />
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        )}
        {detail.isPending || gone ? (
          <ActivityIndicator color="#39705d" style={styles.loading} />
        ) : detail.isError ? (
          <Pressable accessibilityRole="button" onPress={() => void detail.refetch()}>
            <Text style={styles.error}>학습을 불러오지 못했어요. 다시 시도</Text>
          </Pressable>
        ) : (
          <ChatTimeline
            key={sessionId}
            ref={timelineRef}
            emptyText="아직 대화가 없어요."
            history={history}
            messages={messages}
            renderMessage={(item) => (
              <MessageBubble
                active={
                  item.type === 'PROBLEM' &&
                  item.problemId !== null &&
                  problem?.id === item.problemId &&
                  session?.state === 'SOLVING'
                }
                imageSource={(problemId) => parentProblemImage(studentId, sessionId, problemId)}
                item={item}
                studentName={student?.nickname}
                viewer="parent"
              />
            )}
          />
        )}
        {!!sendError && (
          <Text accessibilityRole="alert" style={[styles.voiceStatus, styles.composerStatus]}>
            {sendError}
          </Text>
        )}
        {session && (
          <View style={[styles.composer, local.composer]}>
            {/* Locked, the same input and button stay in place, so the area keeps its height. */}
            <View style={local.composerRow}>
              <ComposerInput
                accessibilityLabel={lockNotice ?? '학생에게 보낼 메시지'}
                editable={!lockNotice}
                maxLength={MAX_MESSAGE_LENGTH}
                multiline
                onChangeText={setDraft}
                onSubmit={() => void submit()}
                placeholder={lockNotice ?? placeholder}
                placeholderTextColor={lockNotice ? '#52675e' : '#9aa59f'}
                returnKeyType="send"
                style={[styles.input, local.input, lockNotice && local.lockedInput]}
                submitBehavior="submit"
                // The draft is kept for when the subject is enabled again.
                value={lockNotice ? '' : draft}
              />
              <Pressable
                accessibilityLabel="메시지 보내기"
                accessibilityRole="button"
                disabled={!canSend}
                onPress={() => void submit()}
                style={({ pressed }) => [
                  styles.sendButton,
                  lockNotice ? local.lockedButton : !canSend && styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                {lockNotice ? (
                  <MaterialIcons color="#68756f" name="lock" size={20} />
                ) : send.isPending ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.sendButtonText}>보내기</Text>
                )}
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </ParentScreenFrame>
  );
}

const local = StyleSheet.create({
  historyLink: { paddingHorizontal: 8, paddingVertical: 6 },
  // Pinned under the header; long hints scroll inside the panel, apart from the chat.
  hintPanel: {
    gap: 8,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#ccd5d0',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  hints: { maxHeight: 240 },
  hintsContent: { gap: 8 },
  hint: { gap: 2, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#dce5df', paddingTop: 8 },
  composer: { paddingHorizontal: 14, paddingVertical: 10 },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  lockedInput: { backgroundColor: '#f0f4f1', borderColor: '#dce5df' },
  lockedButton: { backgroundColor: '#e3e9e5' },
  input: { maxHeight: 140 },
});
