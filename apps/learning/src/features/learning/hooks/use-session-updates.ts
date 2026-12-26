import {
  type BackendLearningSession,
  type BackendMessage,
  toChatMessage,
  toLearningSession,
} from '@ai-tutor/api';
import type { LearningSessionView } from '@ai-tutor/domain';
import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { learningAuthSession } from '@/shared/auth-session';
import { config } from '@/shared/config';

import { mergeHistoryItems } from '../timeline';

export interface SessionUpdatesTarget {
  sessionId: string;
  /** WebSocket path of the subscription, such as `/api/learning/sessions/{id}/updates`. */
  path: string;
  /** Session detail key. Its prefix also covers history, problems and images. */
  sessionKey: QueryKey;
  historyKey: QueryKey;
  /** Other queries to refresh after a change, such as session lists. */
  relatedKeys: QueryKey[];
}

interface UpdateFrame {
  type?: string;
  sessionId?: string;
  messages?: BackendMessage[];
  learningSession?: BackendLearningSession | null;
}

/**
 * Follows a session over WebSocket. `changed` messages are merged into the timeline at once,
 * then the session is reloaded over HTTP; `subscribed` and returning to the foreground reload
 * it too, which fills in anything missed while disconnected.
 * `onGone` runs when the server closes with 4404 (deleted or no longer accessible).
 */
export function useSessionUpdates(target: SessionUpdatesTarget | null, onGone?: () => void) {
  const queryClient = useQueryClient();
  const goneHandler = useRef(onGone);
  useEffect(() => {
    goneHandler.current = onGone;
  });
  const sessionId = target?.sessionId ?? null;
  const path = target?.path;
  // Keys are rebuilt each render; serialize them so the socket survives re-renders.
  const keys = target && JSON.stringify([target.sessionKey, target.historyKey, target.relatedKeys]);

  useEffect(() => {
    if (!sessionId || !path || !keys) {
      return;
    }

    const [sessionKey, historyKey, relatedKeys] = JSON.parse(keys) as [
      QueryKey,
      QueryKey,
      QueryKey[],
    ];
    const url = `${config.apiBaseUrl.replace(/^http/, 'ws')}${path}`;
    let socket: WebSocket | undefined;
    let reconnect: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let foreground =
      Platform.OS === 'web' ||
      (AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
    let delay = 500;
    let refreshed = false;
    let dirty = false;
    let synchronizing = false;

    async function synchronize() {
      dirty = true;
      if (synchronizing) {
        return;
      }
      synchronizing = true;
      try {
        while (dirty && !stopped) {
          dirty = false;
          await queryClient.cancelQueries({ queryKey: sessionKey });
          if (stopped) {
            return;
          }
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: sessionKey }),
            ...relatedKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
          ]);
        }
      } finally {
        synchronizing = false;
      }
    }

    async function applyChange(update: UpdateFrame) {
      if (update.learningSession) {
        const changed = toLearningSession(update.learningSession);
        queryClient.setQueryData<LearningSessionView>(
          sessionKey,
          (current) => current && { ...current, session: changed },
        );
      }
      if (update.messages?.length) {
        await mergeHistoryItems(queryClient, historyKey, update.messages.map(toChatMessage));
      }
    }

    function scheduleReconnect() {
      if (stopped || !foreground || reconnect !== undefined) {
        return;
      }
      reconnect = setTimeout(
        () => {
          reconnect = undefined;
          connect();
        },
        delay + Math.random() * 250,
      );
      delay = Math.min(delay * 2, 15_000);
    }

    function connect() {
      if (stopped || !foreground || socket) {
        return;
      }
      const token = learningAuthSession.getAccessToken();
      if (!token) {
        return;
      }

      let connection: WebSocket;
      try {
        connection = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }
      socket = connection;
      connection.onopen = () => {
        if (socket === connection) {
          connection.send(token);
        }
      };
      connection.onmessage = (event) => {
        if (socket !== connection || typeof event.data !== 'string') {
          return;
        }
        let update: UpdateFrame | null;
        try {
          update = JSON.parse(event.data);
        } catch {
          return;
        }
        if (update?.sessionId !== sessionId) {
          return;
        }
        if (update.type === 'subscribed') {
          delay = 500;
          refreshed = false;
        }
        if (update.type === 'changed') {
          void applyChange(update).finally(() => {
            if (!stopped) {
              void synchronize();
            }
          });
        } else if (update.type === 'subscribed') {
          void synchronize();
        }
      };
      connection.onclose = ({ code }) => {
        if (socket !== connection) {
          return;
        }
        socket = undefined;
        if (code === 4404) {
          relatedKeys.forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
          goneHandler.current?.();
          return;
        }
        if (code === 4401 && learningAuthSession.getAccessToken() === token && !refreshed) {
          refreshed = true;
          void learningAuthSession.refreshAccessToken().then((renewed) => {
            if (renewed) {
              scheduleReconnect();
            }
          }, scheduleReconnect);
          return;
        }
        scheduleReconnect();
      };
    }

    function disconnect() {
      clearTimeout(reconnect);
      reconnect = undefined;
      const connection = socket;
      socket = undefined;
      connection?.close();
    }

    function setForeground(active: boolean) {
      if (foreground === active) {
        return;
      }
      foreground = active;
      if (active) {
        delay = 500;
        void synchronize();
        connect();
      } else {
        disconnect();
      }
    }

    const appState =
      Platform.OS === 'web'
        ? undefined
        : AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    const document = Platform.OS === 'web' ? globalThis.document : undefined;
    const onVisibilityChange = () => {
      if (document?.visibilityState === 'visible') {
        void synchronize();
        connect();
      }
    };
    document?.addEventListener('visibilitychange', onVisibilityChange);
    connect();

    return () => {
      stopped = true;
      document?.removeEventListener('visibilitychange', onVisibilityChange);
      appState?.remove();
      disconnect();
    };
  }, [keys, path, queryClient, sessionId]);
}
