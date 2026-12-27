import { useState } from 'react'
import { PageContainer } from '@keybridge/app-shell'
import { Permission } from '@keybridge/auth-client'
import { Alert, App, Button, Input, Select, Space, Table, Tag } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useSearchParams } from 'react-router'
import { DEMO_PERMISSIONS } from '../../../app/paths'
import { useExportPolicies, usePolicyList } from '../api/policy-api'
import { CreatePolicyModal } from '../components/CreatePolicyModal'
import type { PolicyItem } from '../types'

const STATUS_META: Record<
  PolicyItem['status'],
  { color: string; label: string }
> = {
  ACTIVE: { color: 'green', label: '启用' },
  DRAFT: { color: 'gold', label: '草稿' },
  DISABLED: { color: 'default', label: '停用' },
}

export function PolicyListPage({ apiBase }: { apiBase: string }) {
  const { message } = App.useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const [createOpen, setCreateOpen] = useState(false)

  const keyword = searchParams.get('keyword') ?? ''
  const status = searchParams.get('status') ?? ''
  const page = Math.max(1, Number(searchParams.get('page') ?? 1))
  const pageSize = Math.max(1, Number(searchParams.get('pageSize') ?? 10))

  const [keywordInput, setKeywordInput] = useState(keyword)
  const listQuery = usePolicyList(apiBase, { keyword, status, page, pageSize })
  const exportMutation = useExportPolicies(apiBase)

  function updateSearch(patch: Record<string, string | undefined>) {
    const next = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(patch)) {
      if (!value) next.delete(key)
      else next.set(key, value)
    }
    setSearchParams(next, { replace: true })
  }

  async function handleExport() {
    try {
      const blob = await exportMutation.mutateAsync()
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = 'policies.csv'
      link.click()
      URL.revokeObjectURL(objectUrl)
      message.success('导出成功')
    } catch (error: unknown) {
      message.error(error instanceof Error ? error.message : '导出失败')
    }
  }

  const columns: ColumnsType<PolicyItem> = [
    { title: '编码', dataIndex: 'code', key: 'code' },
    { title: '名称', dataIndex: 'name', key: 'name' },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (value: PolicyItem['status']) => (
        <Tag color={STATUS_META[value].color}>{STATUS_META[value].label}</Tag>
      ),
    },
    {
      title: '限速 (Mbps)',
      dataIndex: 'rateLimitMbps',
      key: 'rateLimitMbps',
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 180,
      render: (value: string) => (
        <span
          style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
        >
          {dayjs(value).format('YYYY-MM-DD HH:mm')}
        </span>
      ),
    },
  ]

  return (
    <PageContainer
      title="策略管理"
      subtitle="标准列表页样板：筛选/分页同步 URL、RBAC 按钮权限、后端字段错误回填与安全 Blob 导出。"
      extra={
        <>
          <Permission code={DEMO_PERMISSIONS.policiesExport}>
            <Button
              onClick={() => void handleExport()}
              loading={exportMutation.isPending}
            >
              导出 CSV
            </Button>
          </Permission>
          <Permission code={DEMO_PERMISSIONS.policiesWrite}>
            <Button type="primary" onClick={() => setCreateOpen(true)}>
              新增策略
            </Button>
          </Permission>
        </>
      }
    >
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search
          placeholder="按编码或名称搜索"
          allowClear
          value={keywordInput}
          onChange={(e) => setKeywordInput(e.target.value)}
          onSearch={(value) =>
            updateSearch({ keyword: value.trim() || undefined, page: '1' })
          }
          style={{ width: 260 }}
        />
        <Select
          placeholder="全部状态"
          allowClear
          value={status || undefined}
          style={{ width: 140 }}
          options={[
            { value: 'ACTIVE', label: '启用' },
            { value: 'DRAFT', label: '草稿' },
            { value: 'DISABLED', label: '停用' },
          ]}
          onChange={(value) =>
            updateSearch({ status: value || undefined, page: '1' })
          }
        />
      </Space>

      {listQuery.isError && (
        <Alert
          type="error"
          showIcon
          title={listQuery.error.message}
          action={
            <Button size="small" onClick={() => void listQuery.refetch()}>
              重试
            </Button>
          }
          style={{ marginBottom: 16 }}
        />
      )}

      <Table<PolicyItem>
        rowKey="id"
        loading={listQuery.isPending}
        columns={columns}
        dataSource={listQuery.data?.items ?? []}
        pagination={{
          current: page,
          pageSize,
          total: listQuery.data?.total ?? 0,
          showSizeChanger: true,
          onChange: (nextPage, nextSize) =>
            updateSearch({
              page: String(nextPage),
              pageSize: String(nextSize),
            }),
        }}
      />

      <CreatePolicyModal
        apiBase={apiBase}
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />
    </PageContainer>
  )
}
