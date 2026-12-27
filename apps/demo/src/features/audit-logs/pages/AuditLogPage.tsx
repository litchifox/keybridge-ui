import { useQuery } from '@tanstack/react-query'
import { ErrorPage, PageContainer } from '@keybridge/app-shell'
import { HttpError, useAuth, usePermission } from '@keybridge/auth-client'
import { Alert, Button, Form, Input, Select, Space, Table, Tag } from 'antd'
import type { TableColumnsType } from 'antd'
import dayjs from 'dayjs'
import { useSearchParams } from 'react-router'
import type { AuditLogItem } from '../../../app/mock-api'
import { DEMO_PERMISSIONS } from '../../../app/paths'

const ACTION_COLORS: Record<AuditLogItem['action'], string> = {
  CREATE: 'green',
  UPDATE: 'blue',
  EXPORT: 'gold',
  LOGIN: 'purple',
}

export function AuditLogPage({ apiBase }: { apiBase: string }) {
  const canRead = usePermission(DEMO_PERMISSIONS.auditRead)
  return canRead ? (
    <AuditLogList apiBase={apiBase} />
  ) : (
    <ErrorPage status={403} message="当前角色没有审计日志访问权限。" />
  )
}

function AuditLogList({ apiBase }: { apiBase: string }) {
  const { http } = useAuth()
  const [search, setSearch] = useSearchParams()
  const keyword = (search.get('keyword') ?? '').trim()
  const action = search.get('action') ?? ''

  const query = useQuery({
    queryKey: ['demo', 'audit-logs', { keyword, action }],
    queryFn: ({ signal }) => {
      const qs = new URLSearchParams()
      if (keyword) qs.set('keyword', keyword)
      if (action) qs.set('action', action)
      return http.request<{ items: AuditLogItem[]; total: number }>(
        `${apiBase}/audit-logs${qs.size > 0 ? `?${qs}` : ''}`,
        { signal },
      )
    },
  })

  function applyFilters(values: { keyword?: string; action?: string }) {
    const next = new URLSearchParams()
    if (values.keyword?.trim()) next.set('keyword', values.keyword.trim())
    if (values.action) next.set('action', values.action)
    if (next.toString() === search.toString()) {
      void query.refetch()
    } else {
      setSearch(next)
    }
  }

  const columns: TableColumnsType<AuditLogItem> = [
    { title: '日志编号', dataIndex: 'id', width: 120 },
    { title: '操作人', dataIndex: 'actor', width: 140 },
    {
      title: '动作',
      dataIndex: 'action',
      width: 110,
      render: (val: AuditLogItem['action']) => (
        <Tag color={ACTION_COLORS[val]}>{val}</Tag>
      ),
    },
    { title: '目标对象', dataIndex: 'target', width: 170 },
    { title: '操作详情', dataIndex: 'detail' },
    {
      title: '时间',
      dataIndex: 'createdAt',
      width: 192,
      render: (val: string) => (
        <span
          style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
        >
          {dayjs(val).format('YYYY-MM-DD HH:mm:ss')}
        </span>
      ),
    },
  ]

  return (
    <PageContainer
      title="审计日志"
      subtitle="位于三级子菜单（策略与治理 → 可观测性 → 审计日志），切到其他页签后将保持独立的筛选条件。"
    >
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <Form
          key={`${keyword}:${action}`}
          layout="inline"
          initialValues={{ keyword, action: action || undefined }}
          onFinish={applyFilters}
        >
          <Form.Item name="keyword">
            <Input
              placeholder="按操作人 / 目标 / 详情搜索"
              allowClear
              style={{ width: 240 }}
            />
          </Form.Item>
          <Form.Item name="action">
            <Select
              allowClear
              placeholder="全部动作"
              style={{ width: 140 }}
              options={[
                { value: 'CREATE', label: 'CREATE' },
                { value: 'UPDATE', label: 'UPDATE' },
                { value: 'EXPORT', label: 'EXPORT' },
                { value: 'LOGIN', label: 'LOGIN' },
              ]}
            />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                查询
              </Button>
              <Button
                onClick={() => {
                  setSearch(new URLSearchParams())
                }}
              >
                重置
              </Button>
            </Space>
          </Form.Item>
        </Form>

        {query.isError && (
          <Alert
            type="error"
            showIcon
            title={
              query.error instanceof HttpError
                ? query.error.message
                : '加载审计日志失败'
            }
          />
        )}

        <Table<AuditLogItem>
          rowKey="id"
          loading={query.isLoading}
          columns={columns}
          dataSource={query.data?.items ?? []}
          pagination={false}
          size="middle"
          scroll={{ x: 'max-content' }}
        />
      </Space>
    </PageContainer>
  )
}
