import { useCallback, useEffect, useRef, useState } from 'react';

import {
  INVALID_RECORDING_MESSAGE,
  MAX_RECORDING_BYTES,
  MAX_RECORDING_DURATION_MS,
  type RecordingPhase,
  type SendRecording,
} from './voice-recording';

const audioFormats = [
  ['audio/webm;codecs=opus', 'webm'],
  ['audio/mp4', 'mp4'],
  ['audio/ogg;codecs=opus', 'ogg'],
] as const;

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
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    return () => {
      active.current?.abort();
      active.current = null;
      recorder.current = null;
    };
  }, [sessionId]);

  const stop = () => {
    if (recorder.current?.state === 'recording') {
      setPhase('sending');
      recorder.current.stop();
    }
  };

  const start = async (onRecording: SendRecording, onError: (message: string) => void) => {
    if (!sessionId || active.current) {
      return;
    }

    const format =
      typeof MediaRecorder !== 'undefined'
        ? audioFormats.find(([mimeType]) => MediaRecorder.isTypeSupported(mimeType))
        : undefined;
    if (!format || !globalThis.navigator?.mediaDevices?.getUserMedia) {
      onError(
        '이 환경에서는 녹음할 수 없어요. HTTPS 또는 localhost에서 마이크를 지원하는 브라우저를 사용해 주세요.',
      );
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setPhase('opening');
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const release = () => {
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (signal.aborted) {
        return;
      }
      signal.addEventListener('abort', release, { once: true });
      const [mimeType, extension] = format;
      const recording = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 64_000,
      });
      recorder.current = recording;

      const audio = await new Promise<Blob>((resolve, reject) => {
        const chunks: Blob[] = [];
        recording.ondataavailable = (event) => chunks.push(event.data);
        recording.onerror = () => reject(new Error('녹음에 실패했어요. 다시 녹음해 주세요.'));
        recording.onstop = () => resolve(new Blob(chunks, { type: recording.mimeType }));
        signal.addEventListener('abort', () => resolve(new Blob()), {
          once: true,
        });
        recording.start();
        setPhase('recording');
        timer = setTimeout(stop, MAX_RECORDING_DURATION_MS);
      });
      release();
      if (signal.aborted) {
        return;
      }
      if (audio.size === 0 || audio.size > MAX_RECORDING_BYTES) {
        onError(INVALID_RECORDING_MESSAGE);
        return;
      }
      setPhase('sending');
      const form = new FormData();
      form.append('audio', audio, `recording.${extension}`);
      await onRecording(form, signal);
    } catch (error) {
      if (!signal.aborted) {
        onError(
          error instanceof DOMException && error.name === 'NotAllowedError'
            ? '브라우저에서 마이크 접근을 허용해 주세요.'
            : '마이크를 사용할 수 없어요. 연결 상태를 확인하고 다시 녹음해 주세요.',
        );
      }
    } finally {
      release();
      if (active.current === controller) {
        active.current = null;
        recorder.current = null;
        setPhase('idle');
      }
    }
  };

  const cancel = useCallback(() => {
    active.current?.abort();
    setStatus({ sessionId, phase: 'idle' });
  }, [sessionId]);

  return { phase, start, cancel, stop };
}
