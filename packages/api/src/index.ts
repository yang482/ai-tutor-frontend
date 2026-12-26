import type {
  ChatMessage,
  LearningProblem,
  LearningSession,
  LearningSessionView,
  LearningSubject,
  ProblemHint,
  TutorReply,
} from '@ai-tutor/domain';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(`API request failed with status ${status}`);
    this.name = 'ApiError';
  }
}

/** The machine-readable `code` of an error body, such as `SUBJECT_DISABLED`. */
export function apiErrorCode(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || typeof error.body !== 'object' || error.body === null) {
    return undefined;
  }
  const code = (error.body as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

export function isApiError(error: unknown, status: number, code?: string | null) {
  return (
    error instanceof ApiError &&
    error.status === status &&
    (code === undefined || apiErrorCode(error) === (code ?? undefined))
  );
}

interface AuthApiOptions {
  baseUrl: string;
  fetch?: typeof globalThis.fetch;
  web?: boolean;
}

interface AuthorizedApiOptions extends AuthApiOptions {
  getAccessToken?: () => string | null;
  refreshAccessToken?: () => Promise<string | null>;
  onForbidden?: (sentToken: string) => Promise<void>;
  getSessionVersion?: () => number;
}

async function parse<T>(response: Response): Promise<T> {
  const body = response.status === 204 ? undefined : await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, body);
  }
  return body as T;
}

async function authorizedRequest(
  options: AuthorizedApiOptions,
  execute: (token?: string | null) => Promise<Response>,
) {
  const version = options.getSessionVersion?.();
  let token = options.getAccessToken?.();
  let response = await execute(token);
  if (
    response.status === 401 &&
    token &&
    options.refreshAccessToken &&
    version === options.getSessionVersion?.()
  ) {
    const current = options.getAccessToken?.();
    token = current === token ? await options.refreshAccessToken() : current;
    if (token && version === options.getSessionVersion?.()) {
      response = await execute(token);
    }
  }
  if (
    response.status === 403 &&
    token &&
    version === options.getSessionVersion?.() &&
    // A 403 with a body code (e.g. SUBJECT_NOT_PERMITTED) is a resource rule, not a role change.
    !(await response
      .clone()
      .json()
      .then((body: { code?: unknown } | null) => typeof body?.code === 'string')
      .catch(() => false))
  ) {
    await options.onForbidden?.(token);
  }
  return response;
}

export interface BackendSubject {
  subjectCode: string;
  name: string;
  enabled: boolean;
}

export interface BackendLearningSession {
  sessionId: string;
  state: LearningSession['state'];
  hintCount: number;
  subjectCode: string;
  subjectName?: string | null;
  subjectEnabled: boolean;
  subjectPermitted: boolean;
  unreadParentMessages: number;
  title: string;
  lastActivityAt?: string | null;
}

export interface BackendProblem {
  problemId: number;
  sessionId: string;
  statement: string;
  state: LearningProblem['state'];
  hintCount: number;
}

export interface BackendMessage {
  messageId: number;
  type: ChatMessage['type'];
  role?: ChatMessage['role'];
  content: string;
  problemId: number | null;
  problemState: ChatMessage['problemState'];
  hasImage: boolean;
}

export interface BackendHint {
  hintNumber: number;
  content: string;
}

export interface BackendLearningSessionView {
  learningSession: BackendLearningSession;
  problem: BackendProblem | null;
  item: BackendMessage | null;
}

interface BackendTutorReply {
  learningSession: BackendLearningSession;
  input: BackendMessage;
  reply: BackendMessage | null;
}

export function toLearningSession(session: BackendLearningSession): LearningSession {
  return {
    id: session.sessionId,
    subjectCode: session.subjectCode,
    subjectName: session.subjectName ?? null,
    subjectEnabled: session.subjectEnabled,
    subjectPermitted: session.subjectPermitted,
    title: session.title,
    state: session.state,
    hintCount: session.hintCount,
    lastActivityAt: session.lastActivityAt ?? null,
    unreadParentMessages: session.unreadParentMessages,
  };
}

export function toLearningProblem(item: BackendProblem): LearningProblem {
  return {
    id: String(item.problemId),
    sessionId: item.sessionId,
    statement: item.statement,
    state: item.state,
    hintCount: item.hintCount,
  };
}

export function toChatMessage(item: BackendMessage): ChatMessage {
  return {
    messageId: item.messageId,
    type: item.type,
    role: item.role ?? null,
    content: item.content,
    problemId: item.problemId === null ? null : String(item.problemId),
    problemState: item.problemState,
    hasImage: item.hasImage,
  };
}

export function toSessionView(view: BackendLearningSessionView): LearningSessionView {
  return {
    session: toLearningSession(view.learningSession),
    problem: view.problem ? toLearningProblem(view.problem) : null,
    item: view.item ? toChatMessage(view.item) : null,
  };
}

export function toProblemHint(hint: BackendHint): ProblemHint {
  return { number: hint.hintNumber, content: hint.content };
}

function historyQuery(offset: number, limit: number, latest: boolean, before?: number | null) {
  return `offset=${offset}&limit=${limit}&latest=${latest}${before ? `&beforeMessageId=${before}` : ''}`;
}

async function imageBlob(response: Response) {
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new ApiError(response.status, await response.json().catch(() => null));
  }
  return response.blob();
}

export function createLearningApi(options: AuthorizedApiOptions) {
  const request = options.fetch ?? globalThis.fetch;
  const learningUrl = `${options.baseUrl.replace(/\/$/, '')}/api/learning`;

  async function authorizedResponse(path: string, init?: RequestInit, resource = 'sessions') {
    const execute = (accessToken: string | null | undefined) =>
      request(`${learningUrl}/${resource}${path}`, {
        ...init,
        credentials: options.web ? 'omit' : init?.credentials,
        headers: {
          Accept: 'application/json',
          ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
          ...init?.headers,
        },
      });

    return authorizedRequest(options, execute);
  }

  async function call<T>(path = '', init?: RequestInit, resource = 'sessions'): Promise<T> {
    return parse<T>(await authorizedResponse(path, init, resource));
  }

  return {
    getSubjects: () =>
      call<BackendSubject[]>('', undefined, 'subjects').then((subjects) =>
        subjects.map(toLearningSubject),
      ),
    getSessions: (offset = 0, limit = 50) =>
      call<BackendLearningSession[]>(`?offset=${offset}&limit=${limit}`).then((sessions) =>
        sessions.map(toLearningSession),
      ),
    createSession: (subjectCode: string) =>
      call<BackendLearningSessionView>('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjectCode }),
      }).then(toSessionView),
    getSession: (sessionId: string) =>
      call<BackendLearningSessionView>(`/${sessionId}`).then(toSessionView),
    renameSession: (sessionId: string, title: string) =>
      call<BackendLearningSessionView>(`/${sessionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionTitle: title }),
      }).then(toSessionView),
    markRead: (sessionId: string, messageId: number) =>
      call<void>(`/${sessionId}/read`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId }),
      }),
    deleteSession: (sessionId: string) => call<void>(`/${sessionId}`, { method: 'DELETE' }),
    getHistory: (
      sessionId: string,
      offset = 0,
      limit = 50,
      latest = false,
      before?: number | null,
    ) =>
      call<BackendMessage[]>(
        `/${sessionId}/history?${historyQuery(offset, limit, latest, before)}`,
      ).then((messages) => messages.map(toChatMessage)),
    getProblemImage: async (sessionId: string, problemId: string, signal?: AbortSignal) => {
      return imageBlob(
        await authorizedResponse(`/${sessionId}/problems/${problemId}/image`, {
          signal,
          headers: { Accept: 'image/jpeg, image/png' },
        }),
      );
    },
    transcribe: (sessionId: string, form: FormData, signal?: AbortSignal) => {
      return call<{ messageText: string }>(`/${sessionId}/transcriptions`, {
        method: 'POST',
        body: form,
        signal,
      });
    },
    storeMessage: (sessionId: string, text: string) =>
      call<BackendMessage>(`/${sessionId}/messages/student`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageText: text }),
      }).then(toChatMessage),
    replyToMessage: (sessionId: string, messageId: number) =>
      call<BackendTutorReply>(`/${sessionId}/messages/${messageId}/reply`, {
        method: 'POST',
      }).then<TutorReply>((response) => ({
        session: toLearningSession(response.learningSession),
        input: toChatMessage(response.input),
        reply: response.reply === null ? null : toChatMessage(response.reply),
      })),
    uploadPhoto: (sessionId: string, photo: Blob, filename = 'problem.jpg') => {
      const form = new FormData();
      form.append('photo', photo, filename);
      return call<BackendLearningSessionView>(`/${sessionId}/photo`, {
        method: 'POST',
        body: form,
      }).then(toSessionView);
    },
  };
}

export type SchoolLevel = 'ELEMENTARY' | 'MIDDLE' | 'HIGH';

export type AccountRole = 'STUDENT' | 'PARENT' | 'ADMIN';

export interface RegistrationInput {
  loginId: string;
  nickname: string;
  password: string;
}

export interface AccountProfile extends Omit<RegistrationInput, 'password'> {
  id: string;
  role: AccountRole;
  schoolLevel: SchoolLevel | null;
  grade: number | null;
}

export interface StudentProfile {
  studentId: string;
  loginId: string;
  nickname: string;
  schoolLevel: SchoolLevel;
  grade: number;
}

export type StudentUpdateInput = Partial<
  Pick<StudentProfile, 'nickname' | 'schoolLevel' | 'grade'>
>;
export type StudentCreationInput = RegistrationInput &
  Pick<StudentProfile, 'schoolLevel' | 'grade'>;

export interface AuthTokens {
  accessToken: string;
  expiresAt: string;
  refreshToken?: string | null;
}

interface BackendAccountProfile extends Omit<AccountProfile, 'id'> {
  accountId: string;
}

function accountProfile({ accountId, ...profile }: BackendAccountProfile): AccountProfile {
  return { id: accountId, ...profile };
}

function createAccountRequest(options: AuthApiOptions) {
  const request = options.fetch ?? globalThis.fetch;
  const baseUrl = options.baseUrl.replace(/\/$/, '');

  return async function send(
    path: string,
    method: 'GET' | 'POST' | 'PATCH' | 'PUT',
    body?: unknown,
    accessToken?: string | null,
    browserWrite = method !== 'GET',
    signal?: AbortSignal,
    accept = 'application/json',
  ) {
    const web = browserWrite && options.web;
    let csrfHeaders: Record<string, string> = {};
    if (web) {
      const response = await request(`${baseUrl}/api/auth/csrf`, {
        credentials: 'include',
        signal,
      });
      const csrf = await parse<{ headerName: string; token: string }>(response);
      csrfHeaders = { 'X-AI-Tutor-Web': '1', [csrf.headerName]: csrf.token };
    }

    return request(`${baseUrl}${path}`, {
      method,
      signal,
      credentials: web ? 'include' : undefined,
      headers: {
        Accept: accept,
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...csrfHeaders,
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  };
}

export function createAuthApi(options: AuthApiOptions) {
  const send = createAccountRequest(options);
  const post = async <T>(
    path: string,
    body?: unknown,
    accessToken?: string,
    signal?: AbortSignal,
  ) => parse<T>(await send(`/api/auth${path}`, 'POST', body, accessToken, true, signal));

  return {
    register: (input: RegistrationInput) =>
      post<BackendAccountProfile>('/register', input).then(accountProfile),
    me: async (accessToken: string, signal?: AbortSignal) =>
      accountProfile(
        await parse<BackendAccountProfile>(
          await send('/api/auth/me', 'GET', undefined, accessToken, false, signal),
        ),
      ),
    login: (loginId: string, password: string) => post<AuthTokens>('/login', { loginId, password }),
    changePassword: (accessToken: string, currentPassword: string, newPassword: string) =>
      post<void>('/password/change', { currentPassword, newPassword }, accessToken),
    refresh: (refreshToken?: string, signal?: AbortSignal) =>
      post<AuthTokens>('/refresh', options.web ? undefined : { refreshToken }, undefined, signal),
    logout: (refreshToken?: string, signal?: AbortSignal) =>
      post<void>('/logout', options.web ? undefined : { refreshToken }, undefined, signal),
  };
}

export { createWebLogout } from './web-logout';

export interface StudentSubjectAssignment {
  /** Subjects that can be newly assigned to the student now. */
  eligibleSubjects: LearningSubject[];
  /** Every stored assignment, including hidden or no-longer-applicable subjects. */
  assignedSubjectCodes: string[];
}

interface BackendStudentSubjectAssignment {
  eligibleSubjects: BackendSubject[];
  assignedSubjectCodes: string[];
}

function toLearningSubject(subject: BackendSubject): LearningSubject {
  return { code: subject.subjectCode, name: subject.name, enabled: subject.enabled };
}

function toSubjectAssignment(
  assignment: BackendStudentSubjectAssignment,
): StudentSubjectAssignment {
  return {
    eligibleSubjects: assignment.eligibleSubjects.map(toLearningSubject),
    assignedSubjectCodes: assignment.assignedSubjectCodes,
  };
}

export type ParentSessionScope = 'active' | 'all';

export function createParentApi(options: AuthorizedApiOptions) {
  const send = createAccountRequest(options);

  function response(
    path: string,
    method: 'GET' | 'POST' | 'PATCH' | 'PUT',
    body?: unknown,
    signal?: AbortSignal,
    accept?: string,
  ) {
    return authorizedRequest(options, (token) =>
      send(`/api/parent/students${path}`, method, body, token, method !== 'GET', signal, accept),
    );
  }

  async function call<T>(
    path: string,
    method: 'GET' | 'POST' | 'PATCH' | 'PUT',
    body?: unknown,
    signal?: AbortSignal,
  ) {
    return parse<T>(await response(path, method, body, signal));
  }

  const sessions = (studentId: string, sessionId?: string) =>
    `/${encodeURIComponent(studentId)}/sessions${sessionId ? `/${encodeURIComponent(sessionId)}` : ''}`;

  return {
    getStudents: (signal?: AbortSignal) => call<StudentProfile[]>('', 'GET', undefined, signal),
    createStudent: (input: StudentCreationInput) => call<StudentProfile>('', 'POST', input),
    updateStudent: (studentId: string, input: StudentUpdateInput) =>
      call<StudentProfile>(`/${encodeURIComponent(studentId)}`, 'PATCH', input),
    resetStudentPassword: (studentId: string, newPassword: string) =>
      call<void>(`/${encodeURIComponent(studentId)}/password/reset`, 'POST', {
        newPassword,
      }),
    getStudentSubjects: (studentId: string, signal?: AbortSignal) =>
      call<BackendStudentSubjectAssignment>(
        `/${encodeURIComponent(studentId)}/subjects`,
        'GET',
        undefined,
        signal,
      ).then(toSubjectAssignment),
    replaceStudentSubjects: (studentId: string, subjectCodes: string[]) =>
      call<BackendStudentSubjectAssignment>(`/${encodeURIComponent(studentId)}/subjects`, 'PUT', {
        subjectCodes,
      }).then(toSubjectAssignment),
    /** `active` lists in-progress sessions; `all` adds finished ones, most recent first. */
    getSessions: (
      studentId: string,
      scope: ParentSessionScope = 'active',
      offset = 0,
      limit = 50,
      signal?: AbortSignal,
    ) =>
      call<BackendLearningSession[]>(
        `${sessions(studentId)}?scope=${scope}&offset=${offset}&limit=${limit}`,
        'GET',
        undefined,
        signal,
      ).then((items) => items.map(toLearningSession)),
    getSession: (studentId: string, sessionId: string, signal?: AbortSignal) =>
      call<BackendLearningSessionView>(
        sessions(studentId, sessionId),
        'GET',
        undefined,
        signal,
      ).then(toSessionView),
    getHistory: (
      studentId: string,
      sessionId: string,
      offset = 0,
      limit = 50,
      latest = false,
      before?: number | null,
      signal?: AbortSignal,
    ) =>
      call<BackendMessage[]>(
        `${sessions(studentId, sessionId)}/history?${historyQuery(offset, limit, latest, before)}`,
        'GET',
        undefined,
        signal,
      ).then((items) => items.map(toChatMessage)),
    getProblemImage: async (
      studentId: string,
      sessionId: string,
      problemId: string,
      signal?: AbortSignal,
    ) =>
      imageBlob(
        await response(
          `${sessions(studentId, sessionId)}/problems/${encodeURIComponent(problemId)}/image`,
          'GET',
          undefined,
          signal,
          'image/jpeg, image/png',
        ),
      ),
    getHints: (studentId: string, sessionId: string, problemId: string, signal?: AbortSignal) =>
      call<BackendHint[]>(
        `${sessions(studentId, sessionId)}/problems/${encodeURIComponent(problemId)}/hints`,
        'GET',
        undefined,
        signal,
      ).then((hints) => hints.map(toProblemHint)),
    sendMessage: (studentId: string, sessionId: string, messageText: string) =>
      call<BackendMessage>(`${sessions(studentId, sessionId)}/messages`, 'POST', {
        messageText,
      }).then(toChatMessage),
    /** WebSocket path for live updates of a student's in-progress session. */
    updatesPath: (studentId: string, sessionId: string) =>
      `/api/parent/students${sessions(studentId, sessionId)}/updates`,
  };
}

export interface AdminSubject {
  subjectCode: string;
  name: string;
  visible: boolean;
  enabled: boolean;
  displayOrder: number;
  schoolLevels: SchoolLevel[];
}

export function createAdminSubjectApi(options: AuthApiOptions) {
  const send = createAccountRequest(options);
  const path = '/api/admin/subjects';

  return {
    list: async (token: string) => parse<AdminSubject[]>(await send(path, 'GET', undefined, token)),
    create: async (token: string, subject: AdminSubject) =>
      parse<AdminSubject>(await send(path, 'POST', subject, token)),
    update: async (
      token: string,
      code: string,
      changes: Partial<Omit<AdminSubject, 'subjectCode'>>,
    ) =>
      parse<AdminSubject>(
        await send(`${path}/${encodeURIComponent(code)}`, 'PATCH', changes, token),
      ),
  };
}
