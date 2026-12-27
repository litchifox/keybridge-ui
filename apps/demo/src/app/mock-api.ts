import type {
  FetchLike,
  MenuItemContract,
  MockAdapterController,
} from '@keybridge/auth-client'
import { filterMenuTreeByPermissions } from '@keybridge/app-shell'
import type { components } from '../generated/demo'
import { DEMO_MENU_TREE } from './menu-config'
import { DEMO_PERMISSIONS } from './paths'

type PolicyItem = components['schemas']['PolicyItem']

export interface AuditLogItem {
  id: string
  actor: string
  action: 'CREATE' | 'UPDATE' | 'EXPORT' | 'LOGIN'
  target: string
  detail: string
  createdAt: string
}

const SEED_AUDIT_LOGS: AuditLogItem[] = [
  {
    id: 'LOG-2001',
    actor: 'alice.admin',
    action: 'CREATE',
    target: 'POL-PRO-200M',
    detail: '新增尊享 200M 保障策略',
    createdAt: '2026-10-12T16:10:00Z',
  },
  {
    id: 'LOG-2002',
    actor: 'alice.admin',
    action: 'EXPORT',
    target: 'policies.csv',
    detail: '导出当前 4 条策略快照',
    createdAt: '2026-10-12T15:42:00Z',
  },
  {
    id: 'LOG-2003',
    actor: 'bob.viewer',
    action: 'LOGIN',
    target: 'keybridge-demo',
    detail: '通过 OIDC PKCE 完成登录',
    createdAt: '2026-10-12T14:05:00Z',
  },
  {
    id: 'LOG-2004',
    actor: 'alice.admin',
    action: 'UPDATE',
    target: 'POL-FUP-1M',
    detail: '调整达量降速策略状态为 DRAFT',
    createdAt: '2026-10-11T18:20:00Z',
  },
]

const SEED_POLICIES: PolicyItem[] = [
  {
    id: '10001',
    code: 'POL-STD-50M',
    name: '标准 50M 限速策略',
    status: 'ACTIVE',
    rateLimitMbps: '50',
    updatedAt: '2026-10-01T08:30:00Z',
  },
  {
    id: '10002',
    code: 'POL-PRO-200M',
    name: '尊享 200M 保障策略',
    status: 'ACTIVE',
    rateLimitMbps: '200',
    updatedAt: '2026-10-05T11:20:00Z',
  },
  {
    id: '10003',
    code: 'POL-FUP-1M',
    name: '达量降速 1M 兜底策略',
    status: 'DRAFT',
    rateLimitMbps: '1',
    updatedAt: '2026-10-12T15:00:00Z',
  },
  {
    id: '10004',
    code: 'POL-LEGACY-10M',
    name: '历史套餐 10M 策略',
    status: 'DISABLED',
    rateLimitMbps: '10',
    updatedAt: '2026-09-18T09:15:00Z',
  },
]

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json;charset=UTF-8' },
  })
}

export function createDemoMockFetcher(
  controller: MockAdapterController,
): FetchLike {
  const store: PolicyItem[] = [...SEED_POLICIES]
  const auditLogs: AuditLogItem[] = [...SEED_AUDIT_LOGS]
  let seq = 10005
  let auditSeq = 2005

  return async (input, init) => {
    const url = new URL(input, 'https://mock.local')
    const method = (init?.method ?? 'GET').toUpperCase()

    if (!controller.isAuthenticated()) {
      return jsonResponse(
        { code: 'UNAUTHENTICATED', message: '会话已失效，请重新登录' },
        401,
      )
    }

    const persona = controller.getPersona()

    if (url.pathname === '/api/demo/me' && method === 'GET') {
      const menus: MenuItemContract[] = filterMenuTreeByPermissions(
        DEMO_MENU_TREE,
        persona.permissions,
      )

      return jsonResponse({
        username: persona.username,
        displayName: persona.displayName,
        menus,
        permissions: persona.permissions,
      })
    }

    if (url.pathname === '/api/demo/audit-logs' && method === 'GET') {
      if (!persona.permissions.includes(DEMO_PERMISSIONS.auditRead)) {
        return jsonResponse(
          { code: 'FORBIDDEN', message: '当前角色无权查看审计日志' },
          403,
        )
      }
      const keyword = (url.searchParams.get('keyword') ?? '')
        .trim()
        .toLowerCase()
      const action = url.searchParams.get('action') ?? ''
      const filtered = auditLogs.filter((entry) => {
        const matchKeyword =
          !keyword ||
          entry.actor.toLowerCase().includes(keyword) ||
          entry.target.toLowerCase().includes(keyword) ||
          entry.detail.toLowerCase().includes(keyword)
        const matchAction = !action || entry.action === action
        return matchKeyword && matchAction
      })
      return jsonResponse({
        items: filtered,
        total: filtered.length,
      })
    }

    if (url.pathname === '/api/demo/policies' && method === 'GET') {
      if (!persona.permissions.includes(DEMO_PERMISSIONS.policiesRead)) {
        return jsonResponse(
          { code: 'FORBIDDEN', message: '当前角色无权查看策略列表' },
          403,
        )
      }
      const keyword = (url.searchParams.get('keyword') ?? '')
        .trim()
        .toLowerCase()
      const status = url.searchParams.get('status') ?? ''
      const page = Math.max(1, Number(url.searchParams.get('page') ?? 1))
      const pageSize = Math.max(
        1,
        Number(url.searchParams.get('pageSize') ?? 10),
      )

      const filtered = store.filter((item) => {
        const matchKeyword =
          !keyword ||
          item.code.toLowerCase().includes(keyword) ||
          item.name.toLowerCase().includes(keyword)
        const matchStatus = !status || item.status === status
        return matchKeyword && matchStatus
      })
      const start = (page - 1) * pageSize
      return jsonResponse({
        items: filtered.slice(start, start + pageSize),
        total: filtered.length,
        page,
        pageSize,
      })
    }

    if (url.pathname === '/api/demo/policies' && method === 'POST') {
      if (!persona.permissions.includes(DEMO_PERMISSIONS.policiesWrite)) {
        return jsonResponse(
          { code: 'FORBIDDEN', message: '当前角色无权新增策略' },
          403,
        )
      }
      const raw: unknown = init?.body ? JSON.parse(String(init.body)) : {}
      const payload = raw as Partial<
        components['schemas']['CreatePolicyRequest']
      >
      const code = (payload.code ?? '').trim()
      const name = (payload.name ?? '').trim()
      const rateLimitMbps = (payload.rateLimitMbps ?? '').trim()

      const fieldErrors: { field: string; message: string }[] = []
      if (!/^[A-Z0-9-]+$/u.test(code)) {
        fieldErrors.push({
          field: 'code',
          message: '编码仅允许大写字母、数字与连字符',
        })
      } else if (store.some((item) => item.code === code)) {
        fieldErrors.push({ field: 'code', message: '该策略编码已存在' })
      }
      if (name.length < 2) {
        fieldErrors.push({ field: 'name', message: '名称至少需要 2 个字符' })
      }
      if (!/^\d+$/u.test(rateLimitMbps) || Number(rateLimitMbps) <= 0) {
        fieldErrors.push({
          field: 'rateLimitMbps',
          message: '限速值必须是正整数',
        })
      }

      if (fieldErrors.length > 0) {
        return jsonResponse(
          {
            code: 'VALIDATION_FAILED',
            message: '参数校验未通过',
            traceId: `mock-${Date.now().toString(16)}`,
            fieldErrors,
          },
          422,
        )
      }

      const created: PolicyItem = {
        id: String(seq++),
        code,
        name,
        status: 'ACTIVE',
        rateLimitMbps,
        updatedAt: new Date().toISOString(),
      }
      store.unshift(created)
      auditLogs.unshift({
        id: `LOG-${auditSeq++}`,
        actor: persona.username,
        action: 'CREATE',
        target: created.code,
        detail: `新增策略 ${created.name} (${created.rateLimitMbps} Mbps)`,
        createdAt: created.updatedAt,
      })
      return jsonResponse(created, 201)
    }

    if (url.pathname === '/api/demo/policies/export' && method === 'GET') {
      if (!persona.permissions.includes(DEMO_PERMISSIONS.policiesExport)) {
        return jsonResponse(
          { code: 'FORBIDDEN', message: '当前角色无导出权限' },
          403,
        )
      }
      const rows = [
        'id,code,name,status,rateLimitMbps,updatedAt',
        ...store.map(
          (item) =>
            `${item.id},${item.code},"${item.name.replace(/"/gu, '""')}",${item.status},${item.rateLimitMbps},${item.updatedAt}`,
        ),
      ]
      return new Response(rows.join('\n'), {
        status: 200,
        headers: { 'Content-Type': 'text/csv;charset=UTF-8' },
      })
    }

    return jsonResponse({ code: 'NOT_FOUND', message: '接口不存在' }, 404)
  }
}
