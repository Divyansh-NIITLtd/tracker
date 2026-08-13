const BASE = import.meta.env.VITE_API_URL 
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api` 
  : '/api';

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export const api = {
  login: (email: string, password: string) => req<{ user: import('./types').User }>('POST', '/login', { email, password }),
  getUsers: () => req<import('./types').User[]>('GET', '/users'),
  getOdooModules: () => req<import('./types').OdooModule[]>('GET', '/odoo-modules'),
  getLeaves: () => req<import('./types').Leave[]>('GET', '/leaves'),
  addLeave: (data: import('./types').Leave) => req<{ success: boolean; leaves: import('./types').Leave[] }>('POST', '/leaves', data),
  deleteLeave: (data: import('./types').Leave) => req<{ success: boolean; leaves: import('./types').Leave[] }>('DELETE', '/leaves', data),
  getTemplates: () => req<import('./types').DeliverableTemplate[]>('GET', '/deliverable-templates'),
  getContentCreationEst: () => req<import('./types').ContentCreationEst[]>('GET', '/content-creation-est'),
  getClients: () => req<import('./types').Client[]>('GET', '/clients'),
  createClient: (data: { name: string }) => req<{ client: import('./types').Client; existing?: boolean }>('POST', '/clients', data),
  updateClient: (id: string, data: { name: string; industry?: string; contactPerson?: string; contactEmail?: string; notes?: string }) =>
    req<{ success: boolean; client: import('./types').Client }>('PUT', `/clients/${encodeURIComponent(id)}`, data),

  getModules: () => req<import('./types').Module[]>('GET', '/modules'),
  createModule: (data: Partial<import('./types').Module>) => req<import('./types').Module>('POST', '/modules', data),
  updateModule: (id: string, data: Partial<import('./types').Module>) => req<import('./types').Module>('PUT', `/modules/${id}`, data),
  deleteModule: (id: string) => req<{ ok: boolean }>('DELETE', `/modules/${id}`),
  confirmModule: (id: string) => req<import('./types').Module>('POST', `/modules/${id}/confirm`),

  getTasks: (params?: { moduleId?: string; userId?: string }) => {
    const qs = params ? '?' + new URLSearchParams(params as Record<string, string>).toString() : '';
    return req<import('./types').Task[]>('GET', `/tasks${qs}`);
  },
  createTasksBulk: (tasks: Omit<import('./types').Task, 'id'>[]) => req<import('./types').Task[]>('POST', '/tasks/bulk', tasks),
  updateTask: (id: string, data: Partial<import('./types').Task>) => req<import('./types').Task>('PUT', `/tasks/${id}`, data),
  deleteTask: (id: string) => req<{ ok: boolean }>('DELETE', `/tasks/${id}`),

  getTimeLogs: (params?: { userId?: string; date?: string }) => {
    const qs = params ? '?' + new URLSearchParams(params as Record<string, string>).toString() : '';
    return req<import('./types').TimeLog[]>('GET', `/timelogs${qs}`);
  },
  saveTimeLog: (data: Partial<import('./types').TimeLog>) => req<import('./types').TimeLog>('POST', '/timelogs', data),
  updateTimeLog: (id: string, data: Partial<import('./types').TimeLog>) => req<import('./types').TimeLog>('PUT', `/timelogs/${id}`, data),

  getSubmissions: (params?: { userId?: string; moduleId?: string; taskId?: string }) => {
    const qs = params ? '?' + new URLSearchParams(params as Record<string, string>).toString() : '';
    return req<import('./types').Submission[]>('GET', `/submissions${qs}`);
  },
  createSubmission: (data: Omit<import('./types').Submission, 'id' | 'submittedAt' | 'qaStatus'>) =>
    req<import('./types').Submission>('POST', '/submissions', data),
  updateSubmission: (id: string, data: Partial<import('./types').Submission>) =>
    req<import('./types').Submission>('PUT', `/submissions/${id}`, data),

  getAnalyticsSummary: () => req<{ modules: import('./types').ModuleSummary[]; users: import('./types').UserSummary[] }>('GET', '/analytics/summary'),
  getExcelData: () => req<any>('GET', '/analytics/excel'),
  addExcelMember: (data: any) => req<{ success: boolean; members: any[] }>('POST', '/analytics/excel/member', data),
  deleteExcelMember: (role: string) => req<{ success: boolean; members: any[] }>('DELETE', `/analytics/excel/member/${role}`),
  addExcelVendor: (data: { project_id: string; cost: number }) => req<{ success: boolean }>('POST', '/analytics/excel/vendor', data),
  addExcelTool: (data: any) => req<{ success: boolean; tools: any[] }>('POST', '/analytics/excel/tool', data),
  deleteExcelTool: (index: number) => req<{ success: boolean; tools: any[] }>('DELETE', `/analytics/excel/tool/${index}`),

  getOverrunRequests: (params?: { userId?: string; moduleId?: string; taskId?: string; status?: string }) => {
    const qs = params ? '?' + new URLSearchParams(params as Record<string, string>).toString() : '';
    return req<import('./types').OverrunRequest[]>('GET', `/overrun-requests${qs}`);
  },
  createOverrunRequest: (data: Omit<import('./types').OverrunRequest, 'id' | 'createdAt' | 'status'>) =>
    req<import('./types').OverrunRequest>('POST', '/overrun-requests', data),
  updateOverrunRequest: (id: string, status: 'Approved' | 'Rejected') =>
    req<import('./types').OverrunRequest>('PUT', `/overrun-requests/${id}`, { status }),

  // Cost Setup Management
  getCostSetupMembers: () => req<any[]>('GET', '/cost-setup/members'),
  createCostSetupMember: (data: any) => req<any>('POST', '/cost-setup/members', data),
  deleteCostSetupMember: (role: string) => req<{ ok: boolean }>('DELETE', `/cost-setup/members/${role}`),

  getCostSetupVendors: () => req<any[]>('GET', '/cost-setup/vendors'),
  createCostSetupVendor: (data: any) => req<any>('POST', '/cost-setup/vendors', data),
  deleteCostSetupVendor: (id: string) => req<{ ok: boolean }>('DELETE', `/cost-setup/vendors/${id}`),

  // Notifications
  getNotifications: (userId: string) => req<any[]>('GET', `/notifications?userId=${userId}`),
  markNotificationRead: (id: string) => req<any>('PUT', `/notifications/${id}/read`),
  markAllNotificationsRead: (userId: string) => req<any>('PUT', '/notifications/read-all', { userId }),
};
 