#!/usr/bin/env node
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '../..')

function parseArgs(argv) {
  const positional = []
  const flags = {}
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg.startsWith('--')) {
      const key = arg.slice(2)
      const next = argv[i + 1]
      if (next && !next.startsWith('--')) {
        flags[key] = next
        i += 1
      } else {
        flags[key] = 'true'
      }
    } else {
      positional.push(arg)
    }
  }
  return { name: positional[0], flags }
}

function normalizeBase(value) {
  const trimmed = value.trim()
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

function writeText(targetPath, content) {
  mkdirSync(path.dirname(targetPath), { recursive: true })
  writeFileSync(targetPath, content, 'utf8')
}

const { name, flags } = parseArgs(process.argv.slice(2))

if (!name || !/^[a-z0-9][a-z0-9-]*$/u.test(name)) {
  process.stderr.write(
    'Usage: pnpm create-app <app-name> [--base /<name>/] [--api /api/<name>] [--auth oidc|cas-bff|mock] [--title "App Title"]\n',
  )
  process.exit(1)
}

const authMode = flags.auth ?? 'oidc'
if (!['oidc', 'cas-bff', 'mock'].includes(authMode)) {
  process.stderr.write(
    `Unsupported --auth value "${authMode}". Use oidc, cas-bff, or mock.\n`,
  )
  process.exit(1)
}

const appDir = path.join(repoRoot, 'apps', name)
if (existsSync(appDir)) {
  process.stderr.write(`Target directory already exists: ${appDir}\n`)
  process.exit(1)
}

const appBase = normalizeBase(flags.base ?? `/${name}/`)
const apiBase = (flags.api ?? `/api/${name}`).replace(/\/+$/u, '')
const appTitle =
  flags.title ??
  name
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')

writeText(
  path.join(appDir, 'package.json'),
  `${JSON.stringify(
    {
      name: `@keybridge/${name}`,
      private: true,
      version: '0.1.0',
      type: 'module',
      scripts: {
        dev: 'vite',
        typecheck: 'tsc -b',
        build: 'tsc -b && vite build',
        lint: 'eslint src',
        preview: 'vite preview',
      },
      dependencies: {
        '@keybridge/app-shell': 'workspace:*',
        '@keybridge/auth-client': 'workspace:*',
        '@tanstack/react-query': '^5.0.0',
        antd: '^6.0.0',
        dayjs: '^1.11.0',
        react: '^19.2.8',
        'react-dom': '^19.2.8',
        'react-router': '^7.0.0',
      },
      devDependencies: {
        '@keybridge/config': 'workspace:*',
        '@types/node': '^24.13.3',
        '@types/react': '^19.2.18',
        '@types/react-dom': '^19.2.7',
        '@vitejs/plugin-react': '^6.0.1',
        typescript: '~5.9.3',
        vite: '^8.3.0',
      },
    },
    null,
    2,
  )}\n`,
)

writeText(
  path.join(appDir, 'tsconfig.json'),
  `{
  "files": [],
  "references": [
    { "path": "./tsconfig.app.json" },
    { "path": "./tsconfig.node.json" }
  ]
}
`,
)

writeText(
  path.join(appDir, 'tsconfig.app.json'),
  `{
  "extends": "@keybridge/config/tsconfig.app.json",
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.app.tsbuildinfo"
  },
  "include": ["src"]
}
`,
)

writeText(
  path.join(appDir, 'tsconfig.node.json'),
  `{
  "extends": "@keybridge/config/tsconfig.node.json",
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.node.tsbuildinfo"
  },
  "include": ["vite.config.ts"]
}
`,
)

writeText(
  path.join(appDir, 'vite.config.ts'),
  `import { createAppViteConfig } from '@keybridge/config/vite'

export default createAppViteConfig({
  base: '${appBase}',
  proxy: {
    '${apiBase}': {
      target: 'http://localhost:8080',
      changeOrigin: true,
    },
  },
})
`,
)

writeText(
  path.join(appDir, 'index.html'),
  `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${appTitle}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
)

writeText(
  path.join(appDir, 'public/config.json'),
  `${JSON.stringify(
    {
      appTitle,
      appBase,
      apiBase,
      locale: 'zh-CN',
      layout: 'side',
      auth: {
        mode: authMode,
        oidc: {
          authority: 'http://localhost:8180/realms/keybridge',
          clientId: `keybridge-${name}`,
          scope: 'openid profile email',
          tokenStorage: 'memory',
          silentRenew: true,
        },
        casBff: {
          loginPath: `${apiBase}/auth/login`,
          logoutPath: `${apiBase}/auth/logout`,
        },
      },
    },
    null,
    2,
  )}\n`,
)

writeText(
  path.join(appDir, 'src/build.d.ts'),
  `declare const __BUILD_VERSION__: string\n`,
)

writeText(
  path.join(appDir, 'src/features/home/pages/HomePage.tsx'),
  `import { PageContainer } from '@keybridge/app-shell'
import { useCurrentUser } from '@keybridge/auth-client'
import { Typography } from 'antd'

export function HomePage() {
  const { data } = useCurrentUser()
  return (
    <PageContainer title="${appTitle}" subtitle="由 keybridge-ui create-app 生成的应用骨架">
      <Typography.Paragraph>
        当前用户：{data?.displayName ?? data?.username}
      </Typography.Paragraph>
    </PageContainer>
  )
}
`,
)

writeText(
  path.join(appDir, 'src/app/AppRoutes.tsx'),
  `import { useState } from 'react'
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
  type RuntimeAppConfig,
} from '@keybridge/auth-client'
import { Alert, Button } from 'antd'
import { useLocation, useRoutes } from 'react-router'
import { HomePage } from '../features/home/pages/HomePage'

export function AppRoutes({ config }: { config: RuntimeAppConfig }) {
  const location = useLocation()
  const { adapter, initError, logout } = useAuth()
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [loggingOut, setLoggingOut] = useState(false)

  const session = useCurrentUser()
  const content = useRoutes([
    { path: '/', element: <HomePage /> },
    {
      path: '*',
      element: <ErrorPage status={404} message="页面不存在，请从菜单进入。" />,
    },
  ])

  if (location.pathname === '/auth/callback') {
    return <AuthCallbackPage fallbackPath={config.appBase} />
  }
  if (initError) {
    return <ErrorPage title="认证初始化失败" message={initError.message} />
  }
  if (session.isError) {
    const err = session.error
    return (
      <ErrorPage
        status={err instanceof HttpError && err.status === 403 ? 403 : undefined}
        message={err.message}
        onRetry={
          err instanceof HttpError && err.code === 'LOGIN_LOOP'
            ? undefined
            : () => void session.refetch()
        }
      />
    )
  }
  if (!session.data) return <LoadingPage />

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
      authMode={adapter.mode}
      layout={config.layout}
      menus={session.data.menus}
      selectedKey={location.pathname}
      appSwitcher={config.appSwitcher}
      version={__BUILD_VERSION__}
      actions={
        <Button size="small" onClick={() => void handleLogout()} loading={loggingOut}>
          退出登录
        </Button>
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
      {content}
    </AppShell>
  )
}
`,
)

writeText(
  path.join(appDir, 'src/main.tsx'),
  `import '@keybridge/app-shell/base.css'
import { StrictMode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ErrorPage, LoadingPage, ShellProvider } from '@keybridge/app-shell'
import {
  AuthProvider,
  createCasBffAdapter,
  createHttpClient,
  createMockAdapter,
  createOidcAdapter,
  loadRuntimeConfig,
  type RuntimeAppConfig,
} from '@keybridge/auth-client'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { AppRoutes } from './app/AppRoutes'

function createAdapter(config: RuntimeAppConfig) {
  if (config.auth.mode === 'oidc') {
    const oidc = config.auth.oidc
    if (!oidc?.authority || !oidc.clientId) {
      throw new Error('OIDC mode requires auth.oidc.authority and clientId')
    }
    return createOidcAdapter({
      authority: oidc.authority,
      clientId: oidc.clientId,
      appBase: config.appBase,
      scope: oidc.scope,
      redirectPath: oidc.redirectPath,
      postLogoutRedirectPath: oidc.postLogoutRedirectPath,
      tokenStorage: oidc.tokenStorage,
      silentRenew: oidc.silentRenew,
    })
  }
  if (config.auth.mode === 'cas-bff') {
    return createCasBffAdapter({
      appBase: config.appBase,
      loginPath: config.auth.casBff?.loginPath ?? \`\${config.apiBase}/auth/login\`,
      logoutPath: config.auth.casBff?.logoutPath ?? \`\${config.apiBase}/auth/logout\`,
    })
  }
  return createMockAdapter({
    personas: [
      { id: 'admin', username: 'admin', displayName: 'Admin', permissions: [] },
    ],
  }).adapter
}

const root = createRoot(document.getElementById('root')!)
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
})

root.render(
  <StrictMode>
    <ShellProvider>
      <LoadingPage tip="正在加载应用配置…" />
    </ShellProvider>
  </StrictMode>,
)

loadRuntimeConfig(\`\${import.meta.env.BASE_URL}config.json\`)
  .then((config) => {
    const adapter = createAdapter(config)
    const http = createHttpClient({ adapter })
    const basename = config.appBase.replace(/\\/+$/u, '') || '/'
    const isCallbackRoute =
      window.location.pathname === \`\${config.appBase}auth/callback\`

    root.render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <ShellProvider locale={config.locale}>
            <BrowserRouter basename={basename}>
              <AuthProvider
                adapter={adapter}
                http={http}
                mePath={\`\${config.apiBase}/me\`}
                skipInit={isCallbackRoute}
              >
                <AppRoutes config={config} />
              </AuthProvider>
            </BrowserRouter>
          </ShellProvider>
        </QueryClientProvider>
      </StrictMode>,
    )
  })
  .catch((error: unknown) => {
    root.render(
      <StrictMode>
        <ShellProvider>
          <ErrorPage
            title="应用配置加载失败"
            message={error instanceof Error ? error.message : '无法加载 config.json'}
          />
        </ShellProvider>
      </StrictMode>,
    )
  })
`,
)

process.stdout.write(
  `Created apps/${name} (base=${appBase}, api=${apiBase}, auth=${authMode}).\nNext steps:\n  pnpm install\n  pnpm --filter @keybridge/${name} dev\n`,
)
