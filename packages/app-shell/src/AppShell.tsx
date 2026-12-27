import { useMemo, useState, type ReactNode } from 'react'
import type {
  AppSwitcherItem,
  AuthMode,
  MenuItemContract,
} from '@keybridge/auth-client'
import {
  Button,
  Dropdown,
  Layout,
  Menu,
  type MenuProps,
  Space,
  Tag,
  Typography,
} from 'antd'
import { Link } from 'react-router'
import styles from './AppShell.module.css'
import {
  buildShellMenuItems,
  findAncestorKeys,
  type ShellMenuItem,
} from './menu-tree'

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

function toAntdMenuItems(
  items: ShellMenuItem[],
): NonNullable<MenuProps['items']> {
  return items.map((item) =>
    item.children && item.children.length > 0
      ? {
          key: item.key,
          label: item.label,
          children: toAntdMenuItems(item.children),
        }
      : {
          key: item.key,
          label: item.label,
        },
  )
}

export function AppShell({
  title,
  brandPrefix = 'Keybridge',
  username,
  accountId,
  authMode,
  layout = 'side',
  menus,
  selectedKey,
  getMenuHref,
  tabBar,
  appSwitcher,
  actions,
  userMenuItems,
  onLogout,
  loggingOut = false,
  version,
  children,
}: {
  title: string
  brandPrefix?: string
  username: string
  accountId?: string
  authMode?: AuthMode
  layout?: 'side' | 'top'
  menus: MenuItemContract[]
  selectedKey: string
  getMenuHref?: (path: string) => string
  tabBar?: ReactNode
  appSwitcher?: AppSwitcherItem[]
  actions?: ReactNode
  userMenuItems?: NonNullable<MenuProps['items']>
  onLogout?: () => void
  loggingOut?: boolean
  version: string
  children: ReactNode
}) {
  const [collapsed, setCollapsed] = useState(false)
  const [userOpenKeys, setUserOpenKeys] = useState<string[] | null>(null)

  const shellMenuItems = useMemo(
    () =>
      buildShellMenuItems(menus, (item) => {
        const targetPath = item.path ?? '#'
        if (item.external) {
          return (
            <a href={targetPath} target="_blank" rel="noopener noreferrer">
              {item.title}
            </a>
          )
        }
        const href = getMenuHref ? getMenuHref(targetPath) : targetPath
        return <Link to={href}>{item.title}</Link>
      }),
    [menus, getMenuHref],
  )

  const ancestorKeys = useMemo(
    () => findAncestorKeys(shellMenuItems, selectedKey),
    [shellMenuItems, selectedKey],
  )

  const openKeys =
    userOpenKeys === null
      ? ancestorKeys
      : Array.from(new Set([...userOpenKeys, ...ancestorKeys]))

  const antdMenuItems = useMemo(
    () => toAntdMenuItems(shellMenuItems),
    [shellMenuItems],
  )

  const switcherItems =
    appSwitcher && appSwitcher.length > 0
      ? appSwitcher.map((entry) => ({
          key: entry.id,
          label: entry.external ? (
            <a href={entry.href} target="_blank" rel="noopener noreferrer">
              {entry.title} ↗
            </a>
          ) : (
            <a href={entry.href}>{entry.title}</a>
          ),
        }))
      : undefined

  const dropdownUserItems: NonNullable<MenuProps['items']> = [
    {
      key: 'user-info',
      disabled: true,
      label: (
        <div className={styles.userInfoHeader}>
          <span className={styles.userInfoName}>{username}</span>
          {accountId && accountId !== username && (
            <span className={styles.userInfoAccount}>账号：{accountId}</span>
          )}
        </div>
      ),
    },
  ]
  const hasExtraUserItems =
    Boolean(userMenuItems && userMenuItems.length > 0) || Boolean(onLogout)
  if (hasExtraUserItems) {
    dropdownUserItems.push({ type: 'divider' })
  }
  if (userMenuItems && userMenuItems.length > 0) {
    dropdownUserItems.push(...userMenuItems)
  }
  if (onLogout) {
    dropdownUserItems.push({
      key: 'logout',
      label: loggingOut ? '正在退出…' : '退出登录',
      danger: true,
      disabled: loggingOut,
      onClick: onLogout,
    })
  }

  const avatarInitial = (username.trim()[0] ?? 'U').toUpperCase()
  const userArea = hasExtraUserItems ? (
    <Dropdown
      trigger={['click']}
      placement="bottomRight"
      menu={{ items: dropdownUserItems }}
    >
      <button
        type="button"
        className={styles.userTrigger}
        aria-label={`账号菜单 ${username}`}
      >
        <span className={styles.userAvatar}>{avatarInitial}</span>
        <span>{username}</span>
        <span className={styles.userCaret}>▾</span>
      </button>
    </Dropdown>
  ) : (
    <span className={styles.userTrigger}>
      <span className={styles.userAvatar}>{avatarInitial}</span>
      <span>{username}</span>
    </span>
  )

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
        <Space size="small" wrap>
          {actions}
          {userArea}
        </Space>
      </Layout.Header>

      {layout === 'top' ? (
        <>
          <Menu
            mode="horizontal"
            selectedKeys={[selectedKey]}
            items={antdMenuItems}
          />
          {tabBar}
          <Layout.Content className={styles.content}>{children}</Layout.Content>
          <Layout.Footer className={styles.footer}>
            {brandPrefix} · 版本 {version}
          </Layout.Footer>
        </>
      ) : (
        <Layout className={styles.body}>
          <Layout.Sider
            collapsible
            collapsed={collapsed}
            onCollapse={setCollapsed}
            width={232}
            breakpoint="md"
            theme="light"
            className={styles.sider}
          >
            <Menu
              mode="inline"
              className={styles.sideMenu}
              selectedKeys={[selectedKey]}
              openKeys={collapsed ? undefined : openKeys}
              onOpenChange={(keys) => setUserOpenKeys(keys)}
              items={antdMenuItems}
            />
          </Layout.Sider>
          <Layout className={styles.mainColumn}>
            {tabBar}
            <Layout.Content className={styles.sideContent}>
              {children}
            </Layout.Content>
            <Layout.Footer className={styles.footer}>
              {brandPrefix} · 版本 {version}
            </Layout.Footer>
          </Layout>
        </Layout>
      )}
    </Layout>
  )
}
