import { isApiError } from '@ai-tutor/api';
import {
  type LearningSession,
  type LearningSessionView,
  type LearningSubject,
} from '@ai-tutor/domain';
import { WebWorkspaceHeader } from '@ai-tutor/ui';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { type Href, router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/auth-context';
import {
  clearSelectedSessionId,
  getSelectedSessionId,
  saveSelectedSessionId,
} from '@/shared/selected-session-storage';

import {
  learningKeys,
  useCreateSession,
  useDeleteSession,
  useMarkRead,
  useHistory,
  useRenameSession,
  studentProblemImage,
  useSendMessage,
  useSession,
  useSessions,
  useSubjects,
  useTranscribe,
  useUploadPhoto,
} from '../api/learning-queries';
import { ChatTimeline, type ChatTimelineHandle } from '../components/chat-timeline';
import { ComposerInput } from '../components/composer-input';
import { MessageBubble } from '../components/message-bubble';
import { UnreadBadge } from '../components/unread-badge';
import { useComposerHeight } from '../hooks/use-composer-height';
import { useIsForeground } from '../hooks/use-is-foreground';
import { useSessionUpdates } from '../hooks/use-session-updates';
import { useVoiceRecorder } from '../hooks/use-voice-recorder';
import { normalizeSpokenMath } from '../normalize-spoken-math';
import {
  chatKeyboardBehavior,
  confirmSessionDeletion,
  pickProblemPhoto,
  showAlert,
} from '../platform/learning-home-platform';
import { lastExchangeMessage, timelineMessages } from '../timeline';
import { learningHomeStyles as styles } from './learning-home-styles';

const SUBJECT_DISABLED = '사용이 중지된 과목입니다.';
const SUBJECT_NOT_PERMITTED = '이 과목은 지금 학습할 수 없어요';
const EMPTY_SESSIONS: LearningSession[] = [];

export function LearningHomeScreen() {
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string> | null>(null);
  const [draft, setDraft] = useState('');
  const [composerError, setComposerError] = useState<{
    sessionId: string;
    message: string;
  } | null>(null);
  const [failedReplies, setFailedReplies] = useState<Record<string, number | undefined>>({});
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const { composerHeight, resizeHandlers, resetComposerHeight } = useComposerHeight();
  const timelineRef = useRef<ChatTimelineHandle>(null);
  const composerInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const hasRestoredSession = useRef(false);
  const { width } = useWindowDimensions();
  const isCompact = width < 720;
  const subjects = useSubjects();
  const sessionsQuery = useSessions();
  const sessions = sessionsQuery.data ?? EMPTY_SESSIONS;
  const session = sessions.find((item) => item.id === sessionId);
  const subject = subjects.data?.find((item) => item.code === session?.subjectCode);
  // Subjects that left the list are named by the session.
  const subjectLabel = subject?.name ?? session?.subjectName;
  const createSession = useCreateSession();
  const deleteSession = useDeleteSession();
  const renameSession = useRenameSession();
  const sendMessage = useSendMessage(sessionId);
  const transcribe = useTranscribe(sessionId);
  const voice = useVoiceRecorder(sessionId);
  const cancelRecording = voice.cancel;
  const uploadPhoto = useUploadPhoto(sessionId);
  const sessionDetail = useSession(session?.id ?? null);
  const activeProblem = sessionDetail.data?.problem;
  const history = useHistory(sessionId);
  useSessionUpdates(
    session
      ? {
          sessionId: session.id,
          path: `/api/learning/sessions/${session.id}/updates`,
          sessionKey: learningKeys.session(session.id),
          historyKey: learningKeys.history(session.id),
          relatedKeys: [learningKeys.sessions, learningKeys.subjects],
        }
      : null,
  );
  const messages = timelineMessages(history.data);
  const lastExchange = lastExchangeMessage(messages);
  const markRead = useMarkRead();
  const isForeground = useIsForeground();
  const lastMessageId = messages.at(-1)?.messageId;
  const hasUnread = (session?.unreadParentMessages ?? 0) > 0;
  const isSending = sendMessage.isPending || transcribe.isPending || voice.phase === 'sending';
  const isBusy = isSending || uploadPhoto.isPending || voice.phase !== 'idle';
  const isSubjectDisabled =
    (sessionDetail.data?.session.subjectEnabled ?? session?.subjectEnabled) === false;
  const isSubjectNotPermitted =
    (sessionDetail.data?.session.subjectPermitted ?? session?.subjectPermitted) === false;
  const isLearningLocked = isSubjectDisabled || isSubjectNotPermitted;
  const isInputLocked = isBusy || isLearningLocked;
  const isRecordButtonDisabled = isInputLocked && voice.phase !== 'recording';
  const isSendButtonDisabled = isInputLocked || !draft.trim();
  const retryMessageId = sessionId ? failedReplies[sessionId] : undefined;
  const isCompleted = session?.state === 'COMPLETED';
  const visibleComposerError =
    !isLearningLocked && composerError?.sessionId === sessionId
      ? composerError?.message
      : undefined;

  useEffect(() => {
    if (isLearningLocked) {
      cancelRecording();
    }
  }, [cancelRecording, isLearningLocked]);

  useEffect(() => {
    if (sessionId && lastMessageId !== undefined && hasUnread && isForeground) {
      markRead({ sessionId, messageId: lastMessageId });
    }
  }, [hasUnread, isForeground, lastMessageId, markRead, sessionId]);

  const signOut = async () => {
    if (isLoggingOut) {
      return;
    }
    setIsLoggingOut(true);
    try {
      await clearSelectedSessionId();
      await logout();
      router.replace('/');
    } catch {
      showAlert('로그아웃 실패', '로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const startEditingTitle = () => {
    if (!session) {
      return;
    }
    setTitleDraft(session.title || '새 학습 세션');
    setIsEditingTitle(true);
  };

  const saveTitle = async () => {
    const title = titleDraft.trim();
    if (!session || !title || renameSession.isPending) {
      return;
    }
    try {
      await renameSession.mutateAsync({ sessionId: session.id, title });
      setIsEditingTitle(false);
    } catch {
      showAlert('제목 변경 실패', '세션 제목을 변경하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  };

  useEffect(() => {
    if (!sessionsQuery.isSuccess || hasRestoredSession.current) {
      return;
    }
    hasRestoredSession.current = true;
    void getSelectedSessionId().then((savedSessionId) => {
      if (!savedSessionId) {
        return;
      }
      if (sessions.some((candidate) => candidate.id === savedSessionId)) {
        setSessionId((current) => current ?? savedSessionId);
      } else {
        void clearSelectedSessionId();
      }
    });
  }, [sessions, sessionsQuery.isSuccess]);

  useEffect(() => {
    if (
      sessionId &&
      sessionsQuery.isSuccess &&
      !sessions.some((candidate) => candidate.id === sessionId)
    ) {
      void clearSelectedSessionId().then(() => setSessionId(null));
    }
  }, [sessionId, sessions, sessionsQuery.isSuccess]);

  const toggleSubject = (code: string) =>
    setExpandedSubjects((current) => {
      const next = new Set(current ?? (subjects.data?.[0] ? [subjects.data[0].code] : []));
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });

  /** Handles errors that close a subject to learning; returns whether the error was one. */
  const handleSubjectLocked = (error: unknown, id?: string, code?: string) => {
    const isDisabled = isApiError(error, 409, 'SUBJECT_DISABLED');
    if (!isDisabled && !isApiError(error, 403, 'SUBJECT_NOT_PERMITTED')) {
      return false;
    }
    if (id) {
      const lock = isDisabled ? { subjectEnabled: false } : { subjectPermitted: false };
      queryClient.setQueryData<LearningSessionView>(
        learningKeys.session(id),
        (previous) =>
          previous && {
            ...previous,
            session: { ...previous.session, ...lock },
          },
      );
      queryClient.setQueryData<LearningSession[]>(learningKeys.sessions, (previous) =>
        previous?.map((item) => (item.id === id ? { ...item, ...lock } : item)),
      );
      void queryClient.invalidateQueries({
        queryKey: learningKeys.session(id),
        exact: true,
      });
      void queryClient.invalidateQueries({ queryKey: learningKeys.sessions });
    }
    if (isDisabled && code) {
      queryClient.setQueryData<LearningSubject[]>(learningKeys.subjects, (previous) =>
        previous?.map((item) => (item.code === code ? { ...item, enabled: false } : item)),
      );
    }
    void queryClient.invalidateQueries({ queryKey: learningKeys.subjects });
    return true;
  };

  const startSession = async (selectedSubject: LearningSubject) => {
    if (createSession.isPending || !selectedSubject.enabled) {
      return;
    }
    try {
      const created = await createSession.mutateAsync(selectedSubject.code);
      setExpandedSubjects((current) => new Set(current ?? []).add(selectedSubject.code));
      setIsEditingTitle(false);
      setSessionId(created.session.id);
      await saveSelectedSessionId(created.session.id);
    } catch (error) {
      if (handleSubjectLocked(error, undefined, selectedSubject.code)) {
        showAlert(SUBJECT_DISABLED);
        return;
      }
      if (isApiError(error, 409, null)) {
        // The subject is no longer assigned or applicable to the student.
        void subjects.refetch();
        showAlert('학습할 수 없는 과목', '과목 목록을 다시 불러왔어요.');
        return;
      }
      showAlert('연결 오류', '새 세션을 열지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  };

  const sendText = async (id: string, text: string, onStored?: () => void) => {
    let storedMessageId: number | undefined;
    setComposerError(null);
    timelineRef.current?.scrollToLatest();
    try {
      await sendMessage.mutateAsync({
        text,
        onStored: (messageId) => {
          storedMessageId = messageId;
          setFailedReplies((current) => ({ ...current, [id]: undefined }));
          onStored?.();
        },
      });
      timelineRef.current?.scrollToLatest();
    } catch (error) {
      if (storedMessageId !== undefined) {
        setFailedReplies((current) => ({ ...current, [id]: storedMessageId }));
      }
      if (!handleSubjectLocked(error, id) && storedMessageId === undefined) {
        throw error;
      }
    }
  };

  const submit = async (confirmation?: string) => {
    const text = (confirmation ?? draft).trim();
    if (!text || !session || isInputLocked) {
      return;
    }
    try {
      await sendText(session.id, text, () => {
        if (!confirmation) {
          setDraft((current) => (current === draft ? '' : current));
        }
      });
    } catch {
      setComposerError({
        sessionId: session.id,
        message: confirmation
          ? '힌트를 요청하지 못했어요. 잠시 후 문제 확인을 다시 눌러 주세요.'
          : '메시지를 보내지 못했어요. 작성한 내용은 그대로 보관했어요.',
      });
    }
  };

  const toggleRecording = () => {
    if (voice.phase === 'recording') {
      voice.stop();
      return;
    }
    if (!session || isInputLocked) {
      return;
    }

    const id = session.id;
    const tutorQuestion = lastExchange?.type === 'TUTOR_MESSAGE' ? lastExchange.content : undefined;
    const reportError = (message: string) => setComposerError({ sessionId: id, message });
    setComposerError(null);
    void voice.start(async (form, signal) => {
      let text: string;
      try {
        ({ messageText: text } = await transcribe.mutateAsync({
          form,
          signal,
        }));
      } catch (error) {
        if (!signal.aborted && !handleSubjectLocked(error, id)) {
          reportError('음성을 인식하지 못했어요. 다시 녹음해 주세요.');
        }
        return;
      }
      if (signal.aborted) {
        return;
      }
      if (!text.trim()) {
        reportError('인식된 내용이 없어요. 다시 녹음해 주세요.');
        return;
      }
      try {
        await sendText(id, normalizeSpokenMath(text, tutorQuestion));
      } catch {
        reportError('음성 메시지를 저장하지 못했어요. 다시 녹음해 주세요.');
      }
    }, reportError);
  };

  const retryReply = async () => {
    if (!session || retryMessageId === undefined || isInputLocked) {
      return;
    }
    try {
      await sendMessage.mutateAsync({ messageId: retryMessageId });
      setFailedReplies((current) => ({ ...current, [session.id]: undefined }));
      timelineRef.current?.scrollToLatest();
    } catch (error) {
      handleSubjectLocked(error, session.id);
    }
  };

  const uploadSelectedPhoto = async (photo: Blob, filename: string) => {
    if (!session || isInputLocked) {
      return;
    }

    setComposerError(null);
    timelineRef.current?.scrollToLatest();
    try {
      await uploadPhoto.mutateAsync({ photo, filename });
    } catch (error) {
      if (!handleSubjectLocked(error, session.id)) {
        setComposerError({
          sessionId: session.id,
          message: '사진을 올리지 못했어요. 이미지 파일을 확인해 주세요.',
        });
      }
    }
  };

  const deleteCurrentSession = async () => {
    if (!session || deleteSession.isPending) {
      return;
    }

    const confirmation = confirmSessionDeletion();
    const confirmed = typeof confirmation === 'boolean' ? confirmation : await confirmation;
    if (!confirmed) {
      return;
    }

    try {
      await deleteSession.mutateAsync(session.id);
      setDraft('');
      setIsEditingTitle(false);
      setSessionId(null);
      await clearSelectedSessionId();
    } catch {
      showAlert('삭제 실패', '세션을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  };

  const renderSessionRow = (candidate: LearningSession) => (
    <Pressable
      key={candidate.id}
      accessibilityRole="button"
      accessibilityState={{ selected: candidate.id === sessionId }}
      disabled={isBusy}
      onPress={() => {
        setDraft('');
        setIsEditingTitle(false);
        setSessionId(candidate.id);
        void saveSelectedSessionId(candidate.id);
      }}
      style={({ pressed }) => [
        styles.sessionRow,
        candidate.id === sessionId && styles.selectedSession,
        pressed && styles.pressedRow,
      ]}
    >
      <Text style={styles.sessionIcon}>#</Text>
      <View style={styles.sessionLabel}>
        <Text numberOfLines={1} style={styles.sessionName}>
          {candidate.title || '새 학습 세션'}
        </Text>
        <Text style={styles.state}>
          {/* Rows under "이전 세션" sit outside any subject group, so they name theirs. */}
          {candidate.subjectName &&
          !subjects.data?.some((item) => item.code === candidate.subjectCode)
            ? `${candidate.subjectName} · `
            : ''}
          {candidate.subjectEnabled === false
            ? SUBJECT_DISABLED
            : candidate.subjectPermitted === false
              ? SUBJECT_NOT_PERMITTED
              : candidate.state === 'COMPLETED'
                ? '문제 완료'
                : '학습 중'}
        </Text>
      </View>
      {/* The open session is being read right now. */}
      {candidate.id !== sessionId && <UnreadBadge count={candidate.unreadParentMessages} />}
    </Pressable>
  );
  const visibleSubjectCodes = new Set(subjects.data?.map((item) => item.code));
  const uncataloguedSessions = !subjects.isPending
    ? sessions.filter((candidate) => !visibleSubjectCodes.has(candidate.subjectCode))
    : [];

  const isWeb = Platform.OS === 'web';
  const showSidebar = !isCompact || !session;
  const showChat = !isCompact || Boolean(session);

  const accountActions = (
    <>
      <Pressable
        accessibilityLabel="비밀번호 변경"
        accessibilityRole="button"
        onPress={() => router.push('/change-password' as Href)}
        style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}
      >
        <MaterialIcons color="#596660" name="lock" size={21} />
      </Pressable>
      <Pressable
        accessibilityLabel="로그아웃"
        accessibilityRole="button"
        disabled={isLoggingOut}
        onPress={() => void signOut()}
        style={({ pressed }) => [
          styles.logoutButton,
          isLoggingOut && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        {isLoggingOut ? (
          <ActivityIndicator color="#596660" size="small" />
        ) : (
          <MaterialIcons color="#596660" name="logout" size={21} />
        )}
      </Pressable>
    </>
  );

  return (
    <SafeAreaView style={styles.page}>
      {isWeb && <WebWorkspaceHeader title="학습" actions={accountActions} />}
      <View style={styles.workspace}>
        {showSidebar && (
          <View style={[styles.sidebar, isCompact && styles.compactSidebar]}>
            <View style={styles.sidebarHeader}>
              <View style={styles.sidebarTitleRow}>
                <View style={styles.sidebarTitle}>
                  {!isWeb && <Text style={styles.brand}>AI 튜터</Text>}
                  <Text style={isWeb ? styles.subjectHeading : styles.caption}>과목 및 세션</Text>
                </View>
                {!isWeb && accountActions}
              </View>
            </View>
            {subjects.isPending && <ActivityIndicator style={styles.loading} />}
            {subjects.isError && (
              <Pressable accessibilityRole="button" onPress={() => void subjects.refetch()}>
                <Text style={styles.error}>과목을 불러오지 못했어요. 다시 시도</Text>
              </Pressable>
            )}
            {subjects.isSuccess && subjects.data.length === 0 && (
              <Text style={styles.empty}>부모님이 학습 과목을 지정하면 여기에 표시돼요.</Text>
            )}
            {sessionsQuery.isPending && <ActivityIndicator style={styles.loading} />}
            {sessionsQuery.isError && (
              <Pressable accessibilityRole="button" onPress={() => void sessionsQuery.refetch()}>
                <Text style={styles.error}>세션을 불러오지 못했어요. 다시 시도</Text>
              </Pressable>
            )}
            <ScrollView
              contentContainerStyle={styles.subjectList}
              refreshControl={
                <RefreshControl
                  onRefresh={() => void Promise.all([subjects.refetch(), sessionsQuery.refetch()])}
                  refreshing={subjects.isRefetching || sessionsQuery.isRefetching}
                  tintColor="#39705d"
                />
              }
            >
              {subjects.data?.map((item) => {
                const expanded = expandedSubjects
                  ? expandedSubjects.has(item.code)
                  : item.code === subjects.data[0]?.code;
                const itemSessions = sessions.filter(
                  (candidate) => candidate.subjectCode === item.code,
                );
                const unreadCount = itemSessions.reduce(
                  (total, candidate) =>
                    candidate.id === sessionId ? total : total + candidate.unreadParentMessages,
                  0,
                );
                return (
                  <View key={item.code} style={styles.subjectGroup}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded }}
                      onPress={() => toggleSubject(item.code)}
                      style={({ pressed }) => [styles.subjectRow, pressed && styles.pressedRow]}
                    >
                      <Text style={styles.chevron}>{expanded ? '▾' : '▸'}</Text>
                      <Text numberOfLines={1} style={styles.subjectName}>
                        {item.name}
                      </Text>
                      {!item.enabled && <Text style={styles.state}>{SUBJECT_DISABLED}</Text>}
                      {!expanded && <UnreadBadge count={unreadCount} />}
                      <Text style={styles.count}>{itemSessions.length}</Text>
                    </Pressable>
                    {expanded && (
                      <View style={styles.sessionList}>
                        {itemSessions.map(renderSessionRow)}
                        <Pressable
                          accessibilityLabel={`${item.name} 새 세션`}
                          accessibilityRole="button"
                          disabled={isBusy || createSession.isPending || !item.enabled}
                          onPress={() => void startSession(item)}
                          style={({ pressed }) => [
                            styles.newSession,
                            (createSession.isPending || !item.enabled) && styles.disabled,
                            pressed && styles.pressedRow,
                          ]}
                        >
                          {createSession.isPending ? (
                            <ActivityIndicator color="#39705d" size="small" />
                          ) : (
                            <Text style={styles.newSessionText}>＋ 새 세션</Text>
                          )}
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })}
              {uncataloguedSessions.length > 0 && (
                <View style={styles.subjectGroup}>
                  <Text style={styles.caption}>이전 세션</Text>
                  <View style={styles.sessionList}>
                    {uncataloguedSessions.map(renderSessionRow)}
                  </View>
                </View>
              )}
            </ScrollView>
          </View>
        )}

        {showChat && (
          <KeyboardAvoidingView behavior={chatKeyboardBehavior} style={styles.chat}>
            <View style={styles.header}>
              {isCompact && (
                <Pressable
                  accessibilityLabel="과목 및 세션 목록"
                  accessibilityRole="button"
                  disabled={isInputLocked}
                  onPress={() => {
                    setDraft('');
                    setIsEditingTitle(false);
                    setSessionId(null);
                  }}
                  style={styles.backButton}
                >
                  <Text style={styles.backButtonText}>‹</Text>
                </Pressable>
              )}
              <View style={styles.headerTitle}>
                {session && isEditingTitle ? (
                  <View style={styles.renameRow}>
                    <TextInput
                      autoFocus
                      onChangeText={(text) =>
                        setTitleDraft(Array.from(text).slice(0, 100).join(''))
                      }
                      onSubmitEditing={() => void saveTitle()}
                      selectTextOnFocus
                      style={styles.renameInput}
                      value={titleDraft}
                    />
                    <Pressable
                      accessibilityLabel="제목 변경 저장"
                      accessibilityRole="button"
                      disabled={!titleDraft.trim() || renameSession.isPending}
                      onPress={() => void saveTitle()}
                      style={({ pressed }) => [
                        styles.headerIconButton,
                        (!titleDraft.trim() || renameSession.isPending) && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      {renameSession.isPending ? (
                        <ActivityIndicator color="#39705d" size="small" />
                      ) : (
                        <MaterialIcons color="#39705d" name="check" size={22} />
                      )}
                    </Pressable>
                    <Pressable
                      accessibilityLabel="제목 변경 취소"
                      accessibilityRole="button"
                      disabled={renameSession.isPending}
                      onPress={() => setIsEditingTitle(false)}
                      style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}
                    >
                      <MaterialIcons color="#68756f" name="close" size={22} />
                    </Pressable>
                  </View>
                ) : (
                  <Text numberOfLines={1} style={styles.chatSubject}>
                    {session?.title || '학습 공간'}
                  </Text>
                )}
                {session && !isEditingTitle && (
                  <Text accessibilityLiveRegion="polite" style={styles.state}>
                    {subjectLabel ? `${subjectLabel} · ` : ''}
                    {isSubjectDisabled
                      ? SUBJECT_DISABLED
                      : isSubjectNotPermitted
                        ? SUBJECT_NOT_PERMITTED
                        : isCompleted
                          ? '문제 완료'
                          : '학습 중'}
                  </Text>
                )}
              </View>
              {session && !isEditingTitle && (
                <Pressable
                  accessibilityLabel="세션 제목 변경"
                  accessibilityRole="button"
                  onPress={startEditingTitle}
                  style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}
                >
                  <MaterialIcons color="#596660" name="edit" size={21} />
                </Pressable>
              )}
              {session && !isEditingTitle && (
                <Pressable
                  accessibilityLabel="세션 삭제"
                  accessibilityRole="button"
                  disabled={deleteSession.isPending || isBusy}
                  onPress={() => void deleteCurrentSession()}
                  style={({ pressed }) => [
                    styles.deleteSessionButton,
                    (deleteSession.isPending || isBusy) && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  {deleteSession.isPending ? (
                    <ActivityIndicator color="#a33a3a" size="small" />
                  ) : (
                    <MaterialIcons color="#a33a3a" name="delete-outline" size={22} />
                  )}
                </Pressable>
              )}
            </View>
            {session ? (
              <>
                <ChatTimeline
                  key={session.id}
                  ref={timelineRef}
                  emptyText={
                    isLearningLocked ? '저장된 대화가 없습니다.' : '궁금한 문제를 입력해 보세요.'
                  }
                  history={history}
                  messages={messages}
                  renderMessage={(item) => {
                    const isActive =
                      item.type === 'PROBLEM' &&
                      item.problemId !== null &&
                      activeProblem?.id === item.problemId;
                    const isReviewing = isActive && item.problemState === 'REVIEWING_PROBLEM';
                    return (
                      <MessageBubble
                        active={isActive && session.state === 'SOLVING'}
                        imageSource={(problemId) => studentProblemImage(session.id, problemId)}
                        item={item}
                      >
                        {!isLearningLocked &&
                          item.messageId === retryMessageId &&
                          item.messageId === lastExchange?.messageId && (
                            <View>
                              <Text accessibilityLiveRegion="polite" style={styles.voiceStatus}>
                                답변을 받지 못했어요. 보낸 메시지는 저장됐어요.
                              </Text>
                              <Pressable
                                accessibilityRole="button"
                                disabled={isInputLocked}
                                onPress={() => void retryReply()}
                                style={styles.loadEarlierButton}
                              >
                                <Text style={styles.loadEarlierText}>답변 다시 요청</Text>
                              </Pressable>
                            </View>
                          )}
                        {isReviewing && !isLearningLocked && (
                          <View style={styles.composerActions}>
                            <Pressable
                              accessibilityRole="button"
                              disabled={isInputLocked}
                              onPress={() => {
                                setDraft((current) => current || item.content);
                                composerInputRef.current?.focus();
                              }}
                              style={styles.loadEarlierButton}
                            >
                              <Text style={styles.loadEarlierText}>문제 수정</Text>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              disabled={isInputLocked}
                              onPress={() => void submit('맞아요')}
                              style={[styles.sendButton, isInputLocked && styles.disabled]}
                            >
                              <Text style={styles.sendButtonText}>
                                {isSending ? '힌트 준비 중…' : '확인하고 힌트 받기'}
                              </Text>
                            </Pressable>
                          </View>
                        )}
                      </MessageBubble>
                    );
                  }}
                />
                {(visibleComposerError || voice.phase !== 'idle') && (
                  <Text
                    accessibilityLiveRegion="polite"
                    style={[styles.voiceStatus, styles.composerStatus]}
                  >
                    {voice.phase === 'opening'
                      ? '마이크 연결 중…'
                      : voice.phase === 'recording'
                        ? '녹음 중 · 최대 1분'
                        : voice.phase === 'sending'
                          ? transcribe.isPending
                            ? '음성 인식 중…'
                            : '음성 메시지 처리 중…'
                          : visibleComposerError}
                  </Text>
                )}
                {isLearningLocked && (
                  <View style={[styles.composer, styles.lockedComposer]}>
                    <MaterialIcons color="#68756f" name="lock" size={20} />
                    <Text style={styles.lockedComposerText}>
                      {isSubjectDisabled
                        ? '사용이 중지된 과목이에요. 지난 대화는 계속 볼 수 있어요.'
                        : '이 과목은 지금 학습할 수 없어요. 지난 대화는 계속 볼 수 있어요.'}
                    </Text>
                  </View>
                )}
                <View
                  style={[
                    styles.composer,
                    { height: composerHeight },
                    isLearningLocked && { display: 'none' },
                  ]}
                >
                  <View style={styles.resizeHandle}>
                    <View {...resizeHandlers} style={styles.resizeDragArea}>
                      <View style={styles.resizeHandleBar} />
                    </View>
                    <Pressable
                      accessibilityLabel="입력 영역 기본 높이로 복원"
                      accessibilityRole="button"
                      hitSlop={4}
                      onPress={resetComposerHeight}
                      style={({ pressed }) => [styles.resetHeightButton, pressed && styles.pressed]}
                    >
                      <MaterialIcons color="#68756f" name="height" size={22} />
                    </Pressable>
                  </View>
                  <View style={styles.composerBody}>
                    <ComposerInput
                      ref={composerInputRef}
                      editable={!isInputLocked}
                      maxLength={4000}
                      multiline
                      onChangeText={setDraft}
                      onSubmit={() => void submit()}
                      placeholder={
                        session.state === 'REVIEWING_PROBLEM'
                          ? '수정한 문제 전체를 입력하세요'
                          : isCompleted
                            ? '다음 문제를 입력하세요'
                            : '문제나 풀이를 입력하세요'
                      }
                      placeholderTextColor="#9aa59f"
                      returnKeyType="send"
                      style={styles.input}
                      submitBehavior="submit"
                      value={draft}
                    />
                    <View style={styles.composerActions}>
                      <Pressable
                        accessibilityLabel={
                          voice.phase === 'recording' ? '녹음 끝내고 전송' : '음성 녹음 시작'
                        }
                        accessibilityRole="button"
                        disabled={isRecordButtonDisabled}
                        onPress={toggleRecording}
                        style={[styles.attachButton, isRecordButtonDisabled && styles.disabled]}
                      >
                        <MaterialIcons
                          color="#39705d"
                          name={voice.phase === 'recording' ? 'stop' : 'mic'}
                          size={22}
                        />
                      </Pressable>
                      {isWeb && (
                        <Pressable
                          accessibilityRole="button"
                          disabled={isInputLocked}
                          onPress={() =>
                            pickProblemPhoto(
                              (photo, filename) => void uploadSelectedPhoto(photo, filename),
                            )
                          }
                          style={({ pressed }) => [
                            styles.attachButton,
                            styles.photoAttachButton,
                            isInputLocked && styles.disabled,
                            pressed && styles.pressed,
                          ]}
                        >
                          {uploadPhoto.isPending && (
                            <ActivityIndicator color="#39705d" size="small" />
                          )}
                          <Text style={styles.attachButtonText}>문제 사진 첨부</Text>
                        </Pressable>
                      )}
                      <Pressable
                        accessibilityLabel="메시지 보내기"
                        disabled={isSendButtonDisabled}
                        onPress={() => void submit()}
                        style={({ pressed }) => [
                          styles.sendButton,
                          isSendButtonDisabled && styles.disabled,
                          pressed && styles.pressed,
                        ]}
                      >
                        {isSending ? (
                          <ActivityIndicator color="#ffffff" />
                        ) : (
                          <Text style={styles.sendButtonText}>
                            {isCompleted ? '다음 문제' : '보내기'}
                          </Text>
                        )}
                      </Pressable>
                    </View>
                  </View>
                </View>
              </>
            ) : (
              <View style={styles.noSession}>
                <Text style={styles.noSessionTitle}>학습할 세션을 열어주세요</Text>
                <Text style={styles.noSessionDescription}>
                  왼쪽에서 과목을 펼친 뒤 기존 세션을 선택하거나 새 세션을 만들 수 있어요.
                </Text>
              </View>
            )}
          </KeyboardAvoidingView>
        )}
      </View>
    </SafeAreaView>
  );
}
