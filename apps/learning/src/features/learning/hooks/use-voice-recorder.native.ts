import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  INVALID_RECORDING_MESSAGE,
  MAX_RECORDING_BYTES,
  MAX_RECORDING_DURATION_MS,
  type RecordingPhase,
  type SendRecording,
} from './voice-recording';

export function useVoiceRecorder(sessionId: string | null) {
  const [status, setStatus] = useState<{
    sessionId: string | null;
    phase: RecordingPhase;
  }>({
    sessionId,
    phase: 'idle',
  });
  const phase = status.sessionId === sessionId ? status.phase : 'idle';
  const setPhase = (next: RecordingPhase) => setStatus({ sessionId, phase: next });

  const active = useRef<AbortController | null>(null);
  const finish = useRef<((send: boolean) => void) | null>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY, (event) => {
    if (event.hasError || event.mediaServicesDidReset || event.isFinished) {
      finish.current?.(false);
    }
  });

  useEffect(() => () => active.current?.abort(), [sessionId]);

  const start = async (onRecording: SendRecording, onError: (message: string) => void) => {
    if (!sessionId || active.current) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setPhase('opening');

    let audioModeSet = false;
    let prepared = false;
    let file: File | undefined;
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (signal.aborted) {
        return;
      }
      if (!granted) {
        onError('앱 설정에서 마이크 접근을 허용해 주세요.');
        return;
      }
      if (AppState.currentState !== 'active') {
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      audioModeSet = true;
      await recorder.prepareToRecordAsync();
      prepared = true;
      if (recorder.uri) {
        file = new File(recorder.uri);
      }
      if (signal.aborted || AppState.currentState !== 'active') {
        return;
      }

      const shouldSend = await new Promise<boolean>((resolve, reject) => {
        const timer = setTimeout(() => finish.current?.(true), MAX_RECORDING_DURATION_MS);
        const subscription = AppState.addEventListener('change', (state) => {
          if (state !== 'active') {
            finish.current?.(false);
          }
        });
        const abort = () => finish.current?.(false);
        const cleanup = () => {
          finish.current = null;
          clearTimeout(timer);
          subscription.remove();
          signal.removeEventListener('abort', abort);
        };
        finish.current = (send) => {
          cleanup();
          resolve(send);
        };
        signal.addEventListener('abort', abort, { once: true });
        try {
          recorder.record();
          setPhase('recording');
        } catch (error) {
          cleanup();
          reject(error);
        }
      });

      if (!shouldSend || signal.aborted) {
        if (!signal.aborted) {
          onError('녹음이 중단됐어요. 다시 녹음해 주세요.');
        }
        return;
      }
      setPhase('sending');
      await recorder.stop();
      prepared = false;
      if (recorder.uri) {
        file = new File(recorder.uri);
      }
      if (signal.aborted) {
        return;
      }
      if (!file || file.size === 0 || file.size > MAX_RECORDING_BYTES) {
        onError(INVALID_RECORDING_MESSAGE);
        return;
      }

      const form = new FormData();
      // React Native FormData supports URI-backed parts in addition to the DOM types.
      const part = { uri: file.uri, name: 'recording.m4a', type: 'audio/mp4' };
      form.append('audio', part as unknown as Blob);
      await onRecording(form, signal);
    } catch {
      if (!signal.aborted) {
        onError('마이크를 사용할 수 없어요. 다시 녹음해 주세요.');
      }
    } finally {
      if (prepared) {
        try {
          await recorder.stop();
        } catch {
          // Native recording may already have stopped after an interruption.
        }
      }
      if (audioModeSet) {
        await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      }
      try {
        if (file?.exists) {
          file.delete();
        }
      } catch {
        // The cache can also be reclaimed by the system.
      }
      active.current = null;
      if (!signal.aborted) {
        setPhase('idle');
      }
    }
  };

  const cancel = useCallback(() => {
    active.current?.abort();
    setStatus({ sessionId, phase: 'idle' });
  }, [sessionId]);

  return { phase, start, cancel, stop: () => finish.current?.(true) };
}
