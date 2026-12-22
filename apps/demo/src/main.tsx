import '@keybridge/app-shell/base.css'
import { StrictMode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ErrorPage, LoadingPage, ShellProvider } from '@keybridge/app-shell'
import { AuthProvider, loadRuntimeConfig } from '@keybridge/auth-client'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { AppRoutes } from './app/AppRoutes'
import { createDemoRuntime } from './app/bootstrap'

const root = createRoot(document.getElementById('root')!)
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
})

root.render(
  <StrictMode>
    <ShellProvider>
      <LoadingPage tip="正在加载应用配置…" />
    </ShellProvider>
  </StrictMode>,
)

const configUrl = `${import.meta.env.BASE_URL}config.json`

loadRuntimeConfig(configUrl)
  .then((config) => {
    const runtime = createDemoRuntime(config)
    const basename = config.appBase.replace(/\/+$/u, '') || '/'
    const isCallbackRoute =
      window.location.pathname === `${config.appBase}auth/callback`

    root.render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <ShellProvider locale={config.locale}>
            <BrowserRouter basename={basename}>
              <AuthProvider
                adapter={runtime.adapter}
                http={runtime.http}
                mePath={`${config.apiBase}/me`}
                skipInit={isCallbackRoute}
              >
                <AppRoutes
                  config={runtime.config}
                  mockController={runtime.mockController}
                />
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
            message={
              error instanceof Error
                ? error.message
                : '无法读取运行时 config.json'
            }
          />
        </ShellProvider>
      </StrictMode>,
    )
  })
