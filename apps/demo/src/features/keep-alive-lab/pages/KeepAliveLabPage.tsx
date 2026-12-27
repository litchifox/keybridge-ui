import { useState } from 'react'
import { PageContainer } from '@keybridge/app-shell'
import { Alert, Button, Card, Input, Space, Statistic, Typography } from 'antd'
import { Link } from 'react-router'
import { DEMO_PATHS } from '../../../app/paths'

export function KeepAliveLabPage() {
  const [draftNote, setDraftNote] = useState('')
  const [counter, setCounter] = useState(0)

  return (
    <PageContainer
      title="多页签保活实验"
      subtitle="验证切换不同菜单页签时，当前页面的未保存草稿、计数器与筛选条件均完整保留。"
    >
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <Alert
          type="info"
          showIcon
          title="操作提示：在下方输入草稿或增加计数后，点击左侧其他菜单（如「策略管理」「审计日志」）再切回本页签，状态不会丢失；通过页签右键菜单或「页签操作 → 刷新当前页」可主动重置状态。"
        />

        <Card size="small" title="本地组件状态（Keep-Alive 验证）">
          <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
            <Space align="center" size="large">
              <Statistic title="本地计数器" value={counter} />
              <Button type="primary" onClick={() => setCounter((n) => n + 1)}>
                计数 +1
              </Button>
              <Button onClick={() => setCounter(0)}>归零</Button>
            </Space>

            <div>
              <Typography.Text strong>未保存草稿内容：</Typography.Text>
              <Input.TextArea
                aria-label="未保存草稿"
                rows={3}
                style={{ marginTop: 8 }}
                placeholder="输入任意内容后切换其他菜单页签，再切回检查是否保留…"
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
              />
            </div>
          </Space>
        </Card>

        <Card size="small" title="跨页签带参跳转">
          <Space wrap>
            <Link to={`${DEMO_PATHS.policies}?keyword=200M`}>
              <Button>打开「策略管理」并筛选 200M</Button>
            </Link>
            <Link to={`${DEMO_PATHS.auditLogs}?action=CREATE`}>
              <Button>打开「审计日志」并筛选 CREATE</Button>
            </Link>
          </Space>
        </Card>
      </Space>
    </PageContainer>
  )
}
