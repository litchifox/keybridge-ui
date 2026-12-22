import { lazy, Suspense, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  AppShell,
  AuthCallbackPage,
  ErrorPage,
  LoadingPage,
} from '@keybridge/app-shell'
import {
  HttpError,
  useAuth,
  useCurrentUser,
  type MockAdapterController,
  type RuntimeAppConfig,
} from '@keybridge/auth-client'
import { Alert, Button, Select, Space } from 'antd'
import { Navigate, useLocation, useRoutes } from 'react-router'
import { DEMO_PATHS } from './paths'

const OverviewPage = lazy(() =>
  import('../features/overview').then((m) => ({ default: m.OverviewPage })),
)
const PolicyListPage = lazy(() =>
  import('../features/policies').then((m) => ({ default: m.PolicyListPage })),
)

export function AppRoutes({
  config,
  mockController,
}: {
  config: RuntimeAppConfig
  mockController?: MockAdapterController
}) {
  const location = useLocation()
  const { adapter, initError, logout } = useAuth()
  const queryClient = useQueryClient()
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [loggingOut, setLoggingOut] = useState(false)
  const [mockTick, setMockTick] = useState(0)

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

  const session = useCurrentUser()
  const content = useRoutes([
    {
      path: DEMO_PATHS.home,
      element: <Navigate to={DEMO_PATHS.policies} replace />,
    },
    {
      path: DEMO_PATHS.overview,
      element: <OverviewPage config={config} />,
    },
    {
      path: DEMO_PATHS.policies,
      element: <PolicyListPage apiBase={config.apiBase} />,
    },
    {
      path: '*',
      element: (
        <ErrorPage
          status={404}
          message="请检查页面路径，或从左侧菜单重新进入。"
        />
      ),
    },
  ])

  // Handle OIDC callback before gating on /me session query.
  if (location.pathname === DEMO_PATHS.authCallback) {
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
      key={mockTick}
      title={config.appTitle}
      username={session.data.displayName ?? session.data.username}
      authMode={adapter.mode}
      layout={config.layout}
      menus={session.data.menus}
      selectedKey={location.pathname}
      appSwitcher={config.appSwitcher}
      version={__BUILD_VERSION__}
      actions={
        <Space>
          {mockController && (
            <>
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
              <Button
                size="small"
                onClick={() => mockController.expireSession()}
              >
                模拟过期
              </Button>
            </>
          )}
          <Button
            size="small"
            onClick={() => void handleLogout()}
            loading={loggingOut}
          >
            退出登录
          </Button>
        </Space>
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
      <Suspense fallback={<LoadingPage />}>{content}</Suspense>
    </AppShell>
  )
}
