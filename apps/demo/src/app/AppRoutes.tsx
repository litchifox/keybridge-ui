import {
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  AppShell,
  AuthCallbackPage,
  ErrorPage,
  findMenuTitleByPath,
  LoadingPage,
  useWorkspaceTabsController,
  WorkspaceTabPanes,
  WorkspaceTabs,
} from '@keybridge/app-shell'
import {
  HttpError,
  useAuth,
  useCurrentUser,
  type MockAdapterController,
  type RuntimeAppConfig,
} from '@keybridge/auth-client'
import { Alert, Button, Select, Space } from 'antd'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { DEMO_PATHS } from './paths'

const OverviewPage = lazy(() =>
  import('../features/overview').then((m) => ({ default: m.OverviewPage })),
)
const PolicyListPage = lazy(() =>
  import('../features/policies').then((m) => ({ default: m.PolicyListPage })),
)
const AuditLogPage = lazy(() =>
  import('../features/audit-logs').then((m) => ({ default: m.AuditLogPage })),
)
const KeepAliveLabPage = lazy(() =>
  import('../features/keep-alive-lab').then((m) => ({
    default: m.KeepAliveLabPage,
  })),
)

const DEMO_FALLBACK_TITLES: Record<string, string> = {
  [DEMO_PATHS.overview]: '架构概览',
  [DEMO_PATHS.policies]: '策略管理 (React)',
  [DEMO_PATHS.auditLogs]: '审计日志',
  [DEMO_PATHS.keepAliveLab]: '多页签保活实验',
}

function isDemoTabRoute(pathname: string): boolean {
  return Object.prototype.hasOwnProperty.call(DEMO_FALLBACK_TITLES, pathname)
}

export function AppRoutes({
  config,
  mockController,
}: {
  config: RuntimeAppConfig
  mockController?: MockAdapterController
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const { adapter, initError, logout } = useAuth()
  const queryClient = useQueryClient()
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [loggingOut, setLoggingOut] = useState(false)
  const [, setMockTick] = useState(0)

  useEffect(() => {
    if (!mockController) return
    return mockController.subscribe(() => {
      setMockTick((n) => n + 1)
      if (mockController.isAuthenticated()) {
        void queryClient.invalidateQueries()
      } else {
        queryClient.clear()
      }
    })
  }, [mockController, queryClient])

  const isCallback = location.pathname === DEMO_PATHS.authCallback
  const session = useCurrentUser()
  const menus = useMemo(() => session.data?.menus ?? [], [session.data])

  const resolveTitle = useCallback(
    (pathname: string) =>
      findMenuTitleByPath(menus, pathname) ??
      DEMO_FALLBACK_TITLES[pathname] ??
      pathname,
    [menus],
  )

  const handleNavigate = useCallback(
    (to: string, options?: { replace?: boolean }) => {
      void navigate(to, options)
    },
    [navigate],
  )

  const handleTabRefresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['demo'] })
  }, [queryClient])

  const tabCtrl = useWorkspaceTabsController({
    enabled: Boolean(session.data) && !isCallback,
    pathname: location.pathname,
    search: location.search,
    hash: location.hash,
    homePath: DEMO_PATHS.policies,
    isTabRoute: isDemoTabRoute,
    resolveTitle,
    onNavigate: handleNavigate,
    onRefresh: handleTabRefresh,
  })

  const renderDemoPage = useCallback(
    (pathname: string): ReactNode => {
      switch (pathname) {
        case DEMO_PATHS.overview:
          return <OverviewPage config={config} />
        case DEMO_PATHS.policies:
          return <PolicyListPage apiBase={config.apiBase} />
        case DEMO_PATHS.auditLogs:
          return <AuditLogPage apiBase={config.apiBase} />
        case DEMO_PATHS.keepAliveLab:
          return <KeepAliveLabPage />
        default:
          return (
            <ErrorPage
              status={404}
              message="请检查页面路径，或从左侧菜单重新进入。"
            />
          )
      }
    },
    [config],
  )

  // Handle OIDC callback before gating on /me session query.
  if (isCallback) {
    return <AuthCallbackPage fallbackPath={config.appBase} />
  }

  if (initError) {
    return <ErrorPage title="认证初始化失败" message={initError.message} />
  }

  if (mockController && !mockController.isAuthenticated()) {
    return (
      <ErrorPage
        title="Mock 会话未登录或已过期"
        message="当前处于零后端 Mock 演示模式，点击下方按钮模拟重新登录。"
        extra={
          <Button
            type="primary"
            onClick={() => {
              mockController.signIn()
              void queryClient.invalidateQueries()
            }}
          >
            模拟登录（{mockController.getPersona().displayName}）
          </Button>
        }
      />
    )
  }

  if (session.isError) {
    const err = session.error
    return (
      <ErrorPage
        status={
          err instanceof HttpError && err.status === 403 ? 403 : undefined
        }
        message={err.message}
        onRetry={
          err instanceof HttpError && err.code === 'LOGIN_LOOP'
            ? undefined
            : () => void session.refetch()
        }
      />
    )
  }

  if (!session.data) {
    return <LoadingPage />
  }

  if (location.pathname === DEMO_PATHS.home) {
    return <Navigate to={DEMO_PATHS.policies} replace />
  }

  async function handleLogout() {
    setLogoutError(null)
    setLoggingOut(true)
    try {
      await logout()
    } catch (error: unknown) {
      setLogoutError(error instanceof Error ? error.message : '退出登录失败')
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <AppShell
      title={config.appTitle}
      username={session.data.displayName ?? session.data.username}
      accountId={session.data.username}
      authMode={adapter.mode}
      layout={config.layout}
      menus={menus}
      selectedKey={location.pathname}
      getMenuHref={tabCtrl.getTabHref}
      appSwitcher={config.appSwitcher}
      version={__BUILD_VERSION__}
      onLogout={() => void handleLogout()}
      loggingOut={loggingOut}
      tabBar={
        <WorkspaceTabs
          tabs={tabCtrl.tabs}
          activeKey={tabCtrl.activeKey}
          onSelect={tabCtrl.selectTab}
          onClose={tabCtrl.closeTab}
          onRefresh={tabCtrl.refreshTab}
          onCloseOthers={tabCtrl.closeOthers}
          onCloseRight={tabCtrl.closeRight}
          onCloseAll={tabCtrl.closeAll}
        />
      }
      actions={
        mockController ? (
          <Space size="small">
            <Select
              size="small"
              aria-label="切换演示角色"
              style={{ width: 150 }}
              value={mockController.getPersona().id}
              options={mockController.getPersonas().map((p) => ({
                value: p.id,
                label: p.displayName,
              }))}
              onChange={(id) => mockController.setPersona(id)}
            />
            <Button size="small" onClick={() => mockController.expireSession()}>
              模拟过期
            </Button>
          </Space>
        ) : undefined
      }
    >
      {logoutError && (
        <Alert
          type="error"
          showIcon
          title={logoutError}
          style={{ marginBottom: 16 }}
        />
      )}
      {tabCtrl.isCurrentTabRoute ? (
        <WorkspaceTabPanes
          tabs={tabCtrl.tabs}
          activeKey={tabCtrl.activeKey}
          renderPane={renderDemoPage}
        />
      ) : (
        <ErrorPage
          status={404}
          message="请检查页面路径，或从左侧菜单重新进入。"
        />
      )}
    </AppShell>
  )
}
