export const MAX_RECORDING_BYTES = 5 * 1024 * 1024;
export const MAX_RECORDING_DURATION_MS = 60_000;
export const INVALID_RECORDING_MESSAGE = '녹음이 비어 있거나 너무 길어요. 다시 녹음해 주세요.';

export type RecordingPhase = 'idle' | 'opening' | 'recording' | 'sending';
export type SendRecording = (form: FormData, signal: AbortSignal) => Promise<void>;
