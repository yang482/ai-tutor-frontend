import { createLearningApi } from '@ai-tutor/api';
import type { ChatMessage, LearningSession, LearningSessionView } from '@ai-tutor/domain';
import {
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { Platform } from 'react-native';

import { config } from '@/shared/config';
import { learningAuthSession } from '@/shared/auth-session';

import { mergeHistoryItems } from '../timeline';

const api = createLearningApi({
  baseUrl: config.apiBaseUrl,
  web: Platform.OS === 'web',
  ...learningAuthSession,
});

export const learningKeys = {
  all: ['learning'] as const,
  subjects: ['learning', 'subjects'] as const,
  sessions: ['learning', 'sessions'] as const,
  session: (sessionId: string) => [...learningKeys.all, 'session', sessionId] as const,
  history: (sessionId: string) => [...learningKeys.session(sessionId), 'history'] as const,
  image: (sessionId: string, problemId: string) =>
    [...learningKeys.session(sessionId), 'image', problemId] as const,
};

/**
 * Unassigned subjects and parent messages in sessions that are not open send no live update,
 * so the lists are read again this often.
 */
const LIST_REFRESH_INTERVAL = 15_000;

/**
 * The subjects the student may pick. Read again while the screen is in front, since a
 * session whose subject drops out of it is locked to learning.
 */
export function useSubjects() {
  const focused = useIsFocused();
  return useQuery({
    queryKey: learningKeys.subjects,
    queryFn: api.getSubjects,
    refetchInterval: focused ? LIST_REFRESH_INTERVAL : false,
  });
}

export function useSessions() {
  const focused = useIsFocused();
  return useQuery({
    queryKey: learningKeys.sessions,
    refetchInterval: focused ? LIST_REFRESH_INTERVAL : false,
    queryFn: async () => {
      const sessions: LearningSession[] = [];
      const limit = 100;
      for (let offset = 0; ; offset += limit) {
        const page = await api.getSessions(offset, limit);
        sessions.push(...page);
        if (page.length < limit) {
          return sessions;
        }
      }
    },
  });
}

export function useCreateSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (subjectCode: string) => api.createSession(subjectCode),
    onSuccess: (created) => {
      queryClient.setQueryData<LearningSession[]>(learningKeys.sessions, (current = []) => [
        ...current,
        created.session,
      ]);
    },
  });
}

export function useDeleteSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: string) => api.deleteSession(sessionId),
    onSuccess: (_data, sessionId) => {
      queryClient.setQueryData<LearningSession[]>(learningKeys.sessions, (current = []) =>
        current.filter((session) => session.id !== sessionId),
      );
      queryClient.removeQueries({ queryKey: learningKeys.session(sessionId) });
    },
  });
}

export function useRenameSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ sessionId, title }: { sessionId: string; title: string }) =>
      api.renameSession(sessionId, title),
    onSuccess: (renamed) => {
      queryClient.setQueryData<LearningSession[]>(learningKeys.sessions, (current = []) =>
        current.map((session) => (session.id === renamed.session.id ? renamed.session : session)),
      );
      queryClient.setQueryData(learningKeys.session(renamed.session.id), renamed);
    },
  });
}

/** Tells the server which messages the student has seen, then reads the unread counts again. */
export function useMarkRead() {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: ({ sessionId, messageId }: { sessionId: string; messageId: number }) =>
      api.markRead(sessionId, messageId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: learningKeys.sessions }),
  });
  return mutate;
}

export function useSession(sessionId: string | null) {
  return useQuery({
    queryKey: learningKeys.session(sessionId ?? ''),
    queryFn: () => api.getSession(sessionId!),
    enabled: Boolean(sessionId),
  });
}

export function useHistory(sessionId: string | null) {
  const pageSize = 50;
  return useInfiniteQuery({
    queryKey: learningKeys.history(sessionId ?? ''),
    queryFn: ({ pageParam }) =>
      api.getHistory(sessionId!, 0, pageSize, pageParam === null, pageParam),
    initialPageParam: null as number | null,
    getNextPageParam: (lastPage) =>
      lastPage.length >= pageSize ? lastPage[0]?.messageId : undefined,
    enabled: Boolean(sessionId),
  });
}

export function studentProblemImage(sessionId: string, problemId: string) {
  return {
    queryKey: learningKeys.image(sessionId, problemId),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      api.getProblemImage(sessionId, problemId, signal),
  };
}

function applyHistoryItems(queryClient: QueryClient, sessionId: string, items: ChatMessage[]) {
  return mergeHistoryItems(queryClient, learningKeys.history(sessionId), items);
}

export function useUploadPhoto(sessionId: string | null) {
  return useProblemMutation(sessionId, ({ photo, filename }: { photo: Blob; filename: string }) =>
    api.uploadPhoto(sessionId!, photo, filename),
  );
}

function useProblemMutation<T>(
  sessionId: string | null,
  mutationFn: (input: T) => Promise<LearningSessionView>,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: async (result) => {
      if (!sessionId) {
        return;
      }

      const detailKey = learningKeys.session(sessionId);
      await queryClient.cancelQueries({ queryKey: detailKey, exact: true });
      queryClient.setQueryData(detailKey, result);

      queryClient.setQueryData<LearningSession[]>(learningKeys.sessions, (current = []) =>
        current.map((session) => (session.id === result.session.id ? result.session : session)),
      );

      if (result.item) {
        await applyHistoryItems(queryClient, sessionId, [result.item]);
      }

      if (result.item?.hasImage && result.item.problemId) {
        void queryClient.invalidateQueries({
          queryKey: learningKeys.image(sessionId, result.item.problemId),
        });
      }

      void queryClient.invalidateQueries({ queryKey: learningKeys.history(sessionId) });
    },
  });
}

export function useTranscribe(sessionId: string | null) {
  return useMutation({
    mutationFn: ({ form, signal }: { form: FormData; signal: AbortSignal }) =>
      api.transcribe(sessionId!, form, signal),
  });
}

type SendMessageInput =
  { text: string; onStored: (messageId: number) => void } | { messageId: number };

export function useSendMessage(sessionId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: SendMessageInput) => {
      const id = sessionId!;
      let messageId: number;
      if ('messageId' in input) {
        messageId = input.messageId;
      } else {
        const student = await api.storeMessage(id, input.text);
        messageId = student.messageId;
        input.onStored(messageId);
        await applyHistoryItems(queryClient, id, [student]);
        if (!queryClient.getQueryData(learningKeys.history(id))) {
          void queryClient.invalidateQueries({ queryKey: learningKeys.history(id) });
        }
      }
      try {
        return await api.replyToMessage(id, messageId);
      } catch (error) {
        void queryClient.invalidateQueries({ queryKey: learningKeys.history(id) });
        throw error;
      }
    },
    onSuccess: async (response) => {
      if (!sessionId) {
        return;
      }

      const items = response.reply ? [response.input, response.reply] : [response.input];
      await applyHistoryItems(queryClient, sessionId, items);
      queryClient.setQueryData<LearningSession[]>(learningKeys.sessions, (current = []) =>
        current.map((session) => (session.id === response.session.id ? response.session : session)),
      );

      // The composer can accept the next input while these reads refresh.
      void queryClient.invalidateQueries({ queryKey: learningKeys.session(sessionId) });
      void queryClient.invalidateQueries({ queryKey: learningKeys.history(sessionId) });
    },
  });
}
