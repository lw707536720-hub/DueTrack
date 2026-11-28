export type Me = {
  userId: number;
  email: string;
  displayName: string;
  locale: string;
  timezone: string;
  workspaceId: number;
  workspaceName: string;
  workspaceTimezone: string;
  roleKey: string;
  dataScope: string;
  permissions: string[];
};

export type Row = Record<string, any>;
export type Page<T> = { rows: T[]; total: number; page: number; size: number };

type Envelope<T> = {
  code: string;
  message: string | null;
  params: Record<string, unknown>;
  data: T;
  traceId: string | null;
};

let csrfToken = '';

/** Server error carrying the stable error code so the UI can translate it. */
export class ApiError extends Error {
  code: string;
  traceId: string | null;

  constructor(code: string, message: string, traceId: string | null) {
    super(message);
    this.code = code;
    this.traceId = traceId;
  }
}

export function qs(params: Row = {}): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const text = search.toString();
  return text ? `?${text}` : '';
}

async function raw<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`/api/v1${path}`, {
    credentials: 'include',
    ...init,
    headers
  });
  const body = (await response.json().catch(() => null)) as Envelope<T> | null;
  if (!response.ok) {
    throw new ApiError(body?.code || `HTTP_${response.status}`,
      body?.message || body?.code || `HTTP ${response.status}`, body?.traceId ?? null);
  }
  if (!body || body.code !== 'OK') {
    throw new ApiError(body?.code || 'SYSTEM_INTERNAL_ERROR',
      body?.message || body?.code || 'Unexpected response', body?.traceId ?? null);
  }
  return body.data;
}

export async function ensureCsrf(): Promise<string> {
  if (!csrfToken) {
    csrfToken = await raw<string>('/auth/csrf', {});
  }
  return csrfToken;
}

function resetCsrf() {
  csrfToken = '';
}

export async function login(email: string, password: string): Promise<Me> {
  resetCsrf();
  const token = await ensureCsrf();
  const result = await raw<Me>('/auth/login', {
    method: 'POST',
    headers: { 'X-XSRF-TOKEN': token },
    body: JSON.stringify({ email, password })
  });
  resetCsrf();
  return result;
}

export function me(): Promise<Me> {
  return raw<Me>('/auth/me');
}

export async function logout(): Promise<void> {
  const token = await ensureCsrf();
  await raw<void>('/auth/logout', {
    method: 'POST',
    headers: { 'X-XSRF-TOKEN': token }
  });
  resetCsrf();
}

let dictCache: Promise<Row> | null = null;

/** Drops the shared dictionary snapshot after any change that reshapes it. */
export function invalidateDictionaries() {
  dictCache = null;
}

/** One request per session page instead of one per component. */
function dictionariesOnce(): Promise<Row> {
  if (!dictCache) {
    dictCache = raw<Row>('/dictionaries').catch((failure) => {
      dictCache = null;
      throw failure;
    });
  }
  return dictCache;
}

async function mutate<T>(method: string, path: string, body?: unknown, form = false): Promise<T> {
  let token = await ensureCsrf();
  const build = (value: string): RequestInit => ({
    method,
    headers: { 'X-XSRF-TOKEN': value },
    body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body)
  });
  const finish = (value: T): T => {
    if (/^\/(categories|tags|users|members|roles|departments|locations|contacts)(\/|$)/.test(path)) {
      invalidateDictionaries();
    }
    return value;
  };
  try {
    return finish(await raw<T>(path, build(token)));
  } catch (failure) {
    // Retry only on the stable CSRF code, never on free-text messages.
    if ((failure as ApiError).code === 'AUTH_CSRF_FAILED') {
      resetCsrf();
      token = await ensureCsrf();
      return finish(await raw<T>(path, build(token)));
    }
    throw failure;
  }
}

export function get<T>(path: string, params: Row = {}): Promise<T> {
  return raw<T>(`${path}${qs(params)}`);
}

export const api = {
  dashboard: () => get<Row>('/dashboard'),
  dictionaries: () => dictionariesOnce(),
  myPermissions: () => get<Row>('/me/permissions'),
  myWork: (params: Row) => get<Row>('/my-work', params),
  departmentReport: () => get<Row[]>('/reports/departments'),
  reportOverview: (period: string) => get<Row>('/reports/overview', { period }),

  calendar: (params: Row = {}) => get<Row>('/calendar', params),
  attachmentRegister: (params: Row) => get<Row>('/attachments', params),
  previewAttachment: (id: number) => `/api/v1/attachments/${id}/preview`,
  mailConfig: () => get<Row>('/settings/mail'),
  saveMailConfig: (body: Row) => mutate<Row>('PUT', '/settings/mail', body),
  testMail: (to: string) => mutate<Row>('POST', '/settings/mail/test', { to }),
  mailTemplates: (params: Row = {}) => get<Row[]>('/mail/templates', params),
  updateMailTemplate: (id: number, body: Row) => mutate<void>('PUT', `/mail/templates/${id}`, body),
  previewMailTemplate: (id: number) => mutate<Row>('POST', `/mail/templates/${id}/preview`, {}),
  mailLogs: (params: Row = {}) => get<Row[]>('/mail/logs', params),
  locations: (params: Row = {}) => get<Row[]>('/locations', params),
  createLocation: (body: Row) => mutate<Row>('POST', '/locations', body),
  updateLocation: (id: number, body: Row) => mutate<void>('PUT', `/locations/${id}`, body),
  deleteLocation: (id: number) => mutate<void>('DELETE', `/locations/${id}`),
  contacts: (params: Row = {}) => get<Row[]>('/contacts', params),
  createContact: (body: Row) => mutate<Row>('POST', '/contacts', body),
  updateContact: (id: number, body: Row) => mutate<void>('PUT', `/contacts/${id}`, body),
  deleteContact: (id: number) => mutate<void>('DELETE', `/contacts/${id}`),
  updateCategory: (id: number, body: Row) => mutate<void>('PUT', `/categories/${id}`, body),
  deleteCategory: (id: number) => mutate<void>('DELETE', `/categories/${id}`),
  updateTag: (id: number, body: Row) => mutate<void>('PUT', `/tags/${id}`, body),
  deleteTag: (id: number) => mutate<void>('DELETE', `/tags/${id}`),
  extensions: (params: Row = {}) => get<Row[]>('/extensions', params),
  requestExtension: (body: Row) => mutate<Row>('POST', '/extensions', body),
  decideExtension: (id: number, body: Row) => mutate<Row>('POST', `/extensions/${id}/decide`, body),
  userItems: (id: number) => get<Row[]>(`/users/${id}/items`),

  items: (params: Row) => get<Page<Row>>('/items', params),
  item: (id: number | string) => get<Row>(`/items/${id}`),
  createItem: (body: Row) => mutate<Row>('POST', '/items', body),
  updateItem: (id: number, body: Row) => mutate<Row>('PUT', `/items/${id}`, body),
  deleteItem: (id: number) => mutate<void>('DELETE', `/items/${id}`),
  trash: (params: Row = {}) => get<Row[]>('/items/trash', params),
  recoverItem: (id: number) => mutate<void>('POST', `/items/${id}/recover`, {}),
  purgeItem: (id: number) => mutate<void>('DELETE', `/items/${id}/purge`),
  transition: (id: number, body: Row) => mutate<Row>('POST', `/items/${id}/transition`, body),
  addActivity: (id: number, body: Row) => mutate<Row>('POST', `/items/${id}/activities`, body),
  attachments: (id: number) => get<Row[]>(`/items/${id}/attachments`),
  uploadAttachment: (id: number, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return mutate<Row>('POST', `/items/${id}/attachments`, form, true);
  },
  downloadAttachment: (id: number) => `/api/v1/attachments/${id}/download`,
  deleteAttachment: (id: number) => mutate<void>('DELETE', `/attachments/${id}`),
  exportCsv: (scope: string, scopeId?: number, includeArchived?: boolean) =>
    get<string>('/items/export', { scope, scopeId, includeArchived: includeArchived ? 'true' : '' }),
  importCsv: (file: File | string) => {
    const form = new FormData();
    if (typeof file === 'string') {
      form.append('content', file);
    } else {
      form.append('file', file);
    }
    return mutate<Row>('POST', '/items/import', form, true);
  },
  importTasks: () => get<Row[]>('/import/tasks'),
  exportTasks: () => get<Row[]>('/export/tasks'),

  notifications: (params: Row) => get<Row>('/notifications', params),
  readAll: () => mutate<void>('POST', '/notifications/read-all', {}),
  readNotification: (id: number) => mutate<void>('POST', `/notifications/${id}/read`, {}),
  rules: () => get<Row[]>('/reminder-rules'),
  createRule: (body: Row) => mutate<void>('POST', '/reminder-rules', body),
  updateRule: (id: number, body: Row) => mutate<void>('PUT', `/reminder-rules/${id}`, body),
  deleteRule: (id: number) => mutate<void>('DELETE', `/reminder-rules/${id}`),
  plans: (params: Row) => get<Row[]>('/reminder-plans', params),
  retryPlan: (id: number) => mutate<void>('POST', `/reminder-plans/${id}/retry`, {}),
  logs: (params: Row) => get<Row[]>('/reminder-logs', params),

  templates: () => get<Row[]>('/recurring/templates'),
  createTemplate: (body: Row) => mutate<void>('POST', '/recurring/templates', body),
  updateTemplate: (id: number, body: Row) => mutate<void>('PUT', `/recurring/templates/${id}`, body),
  generateTemplate: (id: number) => mutate<Row[]>('POST', `/recurring/templates/${id}/generate`, {}),
  occurrences: (params: Row) => get<Row[]>('/recurring/occurrences', params),
  skipOccurrence: (id: number, body: Row) => mutate<void>('POST', `/recurring/occurrences/${id}/skip`, body),
  completeOccurrence: (id: number, body: Row) => mutate<void>('POST', `/recurring/occurrences/${id}/complete`, body),

  departments: (params: Row = {}) => get<Row[]>('/departments', params),
  createDepartment: (body: Row) => mutate<Row>('POST', '/departments', body),
  updateDepartment: (id: number, body: Row) => mutate<void>('PUT', `/departments/${id}`, body),
  users: (params: Row = {}) => get<Row[]>('/users', params),
  createUser: (body: Row) => mutate<Row>('POST', '/users', body),
  updateUser: (id: number, body: Row) => mutate<void>('PUT', `/users/${id}`, body),
  resetPassword: (id: number, body: Row) => mutate<void>('POST', `/users/${id}/password`, body),
  resetLink: (id: number) => mutate<Row>('POST', `/users/${id}/reset-link`, {}),
  publicResetPassword: (token: string, password: string) =>
    mutate<void>('POST', '/auth/password/reset', { token, password }),
  members: () => get<Row[]>('/members'),
  invite: (body: Row) => mutate<Row>('POST', '/members', body),
  inviteLink: (userId: number) => mutate<Row>('POST', `/members/${userId}/invite-link`, {}),
  updateMember: (id: number, body: Row) => mutate<void>('PUT', `/members/${id}`, body),
  removeMember: (id: number) => mutate<void>('DELETE', `/members/${id}`),
  roles: () => get<Row[]>('/roles'),
  saveRolePermissions: (id: number, codes: string[]) => mutate<void>('PUT', `/roles/${id}/permissions`, { codes }),
  saveRoleExport: (id: number, allowed: boolean) => mutate<void>('PUT', `/roles/${id}/export`, { allowed }),
  addCategory: (body: Row) => mutate<void>('POST', '/categories', body),
  addTag: (body: Row) => mutate<void>('POST', '/tags', body),
  auditLogs: (params: Row) => get<Row[]>('/audit-logs', params),
  handovers: () => get<Row[]>('/handovers'),
  handoverItems: (id: number) => get<Row[]>(`/handovers/${id}/items`),
  createHandover: (body: Row) => mutate<Row>('POST', '/handovers', body),

  workspace: () => get<Row>('/settings/workspace'),
  updateWorkspace: (body: Row) => mutate<Row>('PUT', '/settings/workspace', body),
  workspaces: () => get<Row[]>('/workspaces'),
  switchWorkspace: (id: number) => mutate<Me>('POST', `/workspaces/${id}/switch`, {}),
  security: () => get<Row>('/settings/security'),
  updateSecurity: (body: Row) => mutate<Row>('PUT', '/settings/security', body),
  account: () => get<Row>('/account'),
  updateAccount: (body: Row) => mutate<Row>('PUT', '/account', body),
  changePassword: (body: Row) => mutate<void>('POST', '/account/password', body)
};
