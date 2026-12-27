import type { NavMenuNode } from '@keybridge/app-shell'
import { DEMO_PATHS, DEMO_PERMISSIONS } from './paths'

/**
 * Code-defined 3-level menu tree for the demo console.
 * Filtered by granted permissions via `filterMenuTreeByPermissions`,
 * while also supporting legacy external links during gradual migration.
 */
export const DEMO_MENU_TREE: NavMenuNode[] = [
  {
    id: 'dir-workspace',
    title: '控制台',
    children: [
      {
        id: 'overview',
        title: '架构概览',
        path: DEMO_PATHS.overview,
      },
    ],
  },
  {
    id: 'dir-governance',
    title: '策略与治理',
    children: [
      {
        id: 'policies',
        title: '策略管理 (React)',
        path: DEMO_PATHS.policies,
        permission: DEMO_PERMISSIONS.policiesRead,
      },
      {
        id: 'dir-observability',
        title: '可观测性',
        children: [
          {
            id: 'audit-logs',
            title: '审计日志',
            path: DEMO_PATHS.auditLogs,
            permission: DEMO_PERMISSIONS.auditRead,
          },
          {
            id: 'keep-alive-lab',
            title: '多页签保活实验',
            path: DEMO_PATHS.keepAliveLab,
          },
        ],
      },
    ],
  },
  {
    id: 'dir-legacy',
    title: '旧版兼容',
    children: [
      {
        id: 'legacy-policies',
        title: '旧版页面入口 (CAS)',
        path: DEMO_PATHS.legacyConsole,
        external: true,
      },
    ],
  },
]
