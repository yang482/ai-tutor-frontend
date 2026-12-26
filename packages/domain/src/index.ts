export type LearningState = 'AWAITING_QUESTION' | 'REVIEWING_PROBLEM' | 'SOLVING' | 'COMPLETED';

// Unknown future values are kept as strings and rendered as plain bubbles.
export type ChatItemType =
  'STUDENT_MESSAGE' | 'TUTOR_MESSAGE' | 'PROBLEM' | 'PARENT_MESSAGE' | (string & {});

export type ChatMessageRole = 'STUDENT' | 'TUTOR' | 'PARENT' | (string & {});

export interface LearningSubject {
  code: string;
  name: string;
  enabled: boolean;
}

export interface LearningSession {
  id: string;
  subjectCode: string;
  /**
   * The subject's current name, also for subjects outside the student's subject list:
   * unassigned, hidden or no-longer-applicable ones. `null` only from a server that does
   * not send it.
   */
  subjectName: string | null;
  subjectEnabled: boolean;
  /** Assigned by the parent and offered at the student's school level; hiding keeps it true. */
  subjectPermitted: boolean;
  title: string;
  state: LearningState;
  hintCount: number;
  /** Last learning activity (ISO-8601), or `null` when the server does not send it. */
  lastActivityAt: string | null;
  /** Parent messages the student has not read yet. */
  unreadParentMessages: number;
}

export interface LearningProblem {
  id: string;
  sessionId: string;
  statement: string;
  state: LearningState;
  hintCount: number;
}

export interface LearningSessionView {
  session: LearningSession;
  problem: LearningProblem | null;
  item: ChatMessage | null;
}

export interface TutorReply {
  session: LearningSession;
  input: ChatMessage;
  reply: ChatMessage | null;
}

export interface ChatMessage {
  messageId: number;
  type: ChatItemType;
  role: ChatMessageRole | null;
  content: string;
  problemId: string | null;
  problemState: LearningState | null;
  hasImage: boolean;
}

export interface ProblemHint {
  number: number;
  content: string;
}

export const learningPolicy = {
  canUploadPhoto: (state: LearningState) =>
    state === 'AWAITING_QUESTION' || state === 'REVIEWING_PROBLEM',
  canFinishProblem: (state: LearningState) => state === 'SOLVING',
  canRequestHint: (state: LearningState) => state === 'SOLVING',
};
