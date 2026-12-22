import type { ReactNode } from 'react'
import type {
  AppSwitcherItem,
  AuthMode,
  MenuItemContract,
} from '@keybridge/auth-client'
import { Button, Dropdown, Layout, Menu, Space, Tag, Typography } from 'antd'
import { Link } from 'react-router'
import styles from './AppShell.module.css'

const AUTH_MODE_COLORS: Record<AuthMode, string> = {
  oidc: 'green',
  'cas-bff': 'orange',
  mock: 'purple',
}

const AUTH_MODE_LABELS: Record<AuthMode, string> = {
  oidc: 'OIDC · JWT',
  'cas-bff': 'CAS · BFF',
  mock: 'MOCK',
}

export function AppShell({
  title,
  brandPrefix = 'Keybridge',
  username,
  authMode,
  layout = 'side',
  menus,
  selectedKey,
  appSwitcher,
  actions,
  version,
  children,
}: {
  title: string
  brandPrefix?: string
  username: string
  authMode?: AuthMode
  layout?: 'side' | 'top'
  menus: MenuItemContract[]
  selectedKey: string
  appSwitcher?: AppSwitcherItem[]
  actions?: ReactNode
  version: string
  children: ReactNode
}) {
  const menuItems = menus.map((item) => ({
    key: item.path,
    label: item.external ? (
      <a href={item.path}>{item.title}</a>
    ) : (
      <Link to={item.path}>{item.title}</Link>
    ),
  }))

  const switcherItems =
    appSwitcher && appSwitcher.length > 0
      ? appSwitcher.map((entry) => ({
          key: entry.id,
          label: (
            <a href={entry.href}>
              {entry.title}
              {entry.external ? ' ↗' : ''}
            </a>
          ),
        }))
      : undefined

  return (
    <Layout className={styles.shell}>
      <Layout.Header className={styles.header}>
        <div className={styles.brandGroup}>
          <Typography.Text className={styles.brand}>
            {brandPrefix} · {title}
          </Typography.Text>
          {authMode && (
            <Tag color={AUTH_MODE_COLORS[authMode]}>
              {AUTH_MODE_LABELS[authMode]}
            </Tag>
          )}
          {switcherItems && (
            <Dropdown menu={{ items: switcherItems }} trigger={['click']}>
              <Button size="small" ghost>
                切换应用 ▾
              </Button>
            </Dropdown>
          )}
        </div>
        <Space wrap>
          <span>{username}</span>
          {actions}
        </Space>
      </Layout.Header>

      {layout === 'top' ? (
        <>
          <Menu
            mode="horizontal"
            selectedKeys={[selectedKey]}
            items={menuItems}
          />
          <Layout.Content className={styles.content}>{children}</Layout.Content>
        </>
      ) : (
        <Layout>
          <Layout.Sider
            width={220}
            breakpoint="md"
            collapsedWidth={0}
            className={styles.sider}
          >
            <Menu
              mode="inline"
              selectedKeys={[selectedKey]}
              items={menuItems}
            />
          </Layout.Sider>
          <Layout.Content className={styles.content}>{children}</Layout.Content>
        </Layout>
      )}

      <Layout.Footer className={styles.footer}>
        {brandPrefix} · 版本 {version}
      </Layout.Footer>
    </Layout>
  )
}
