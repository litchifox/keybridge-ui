import { PageContainer } from '@keybridge/app-shell'
import { useCurrentUser, type RuntimeAppConfig } from '@keybridge/auth-client'
import { Descriptions, Tag, Typography } from 'antd'

export function OverviewPage({ config }: { config: RuntimeAppConfig }) {
  const { data: user } = useCurrentUser()

  return (
    <PageContainer
      title="Keybridge 架构概览"
      subtitle="一套前端业务代码，通过运行时 config.json 在 Mock、CAS-BFF 与 OIDC/JWT 模式间平滑切换。"
    >
      <Descriptions bordered column={1} size="middle">
        <Descriptions.Item label="当前认证模式">
          <Tag color="blue">{config.auth.mode}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="应用基址 / API 前缀">
          <code>{config.appBase}</code> / <code>{config.apiBase}</code>
        </Descriptions.Item>
        <Descriptions.Item label="OIDC Token 存储策略">
          {config.auth.oidc?.tokenStorage ?? 'memory'}（严禁使用 localStorage）
        </Descriptions.Item>
        <Descriptions.Item label="当前登录主体">
          {user?.displayName ?? user?.username}
        </Descriptions.Item>
        <Descriptions.Item label="已授予权限码">
          {user?.permissions.map((perm) => (
            <Tag key={perm}>{perm}</Tag>
          ))}
        </Descriptions.Item>
      </Descriptions>
      <Typography.Paragraph
        type="secondary"
        style={{ marginTop: 16, marginBottom: 0 }}
      >
        部署切换指南：修改同源 <code>config.json</code> 中的{' '}
        <code>auth.mode</code> 即可从 <code>cas-bff</code> 平滑过渡到标准{' '}
        <code>oidc</code>（PKCE + Bearer
        JWT），无需修改业务页面代码或重新构建镜像。
      </Typography.Paragraph>
    </PageContainer>
  )
}
