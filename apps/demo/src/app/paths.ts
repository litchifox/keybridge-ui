export const DEMO_PATHS = {
  home: '/',
  overview: '/overview',
  policies: '/policies',
  auditLogs: '/audit-logs',
  keepAliveLab: '/keep-alive-lab',
  authCallback: '/auth/callback',
  legacyConsole: '/legacy/policies',
} as const

export const DEMO_PERMISSIONS = {
  policiesRead: 'policies:read',
  policiesWrite: 'policies:write',
  policiesExport: 'policies:export',
  auditRead: 'audit:read',
} as const
