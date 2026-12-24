import { useEffect, useState } from 'react'
import { normalizeBasePath, useAuth } from '@keybridge/auth-client'
import { Button } from 'antd'
import { useNavigate } from 'react-router'
import { ErrorPage, LoadingPage } from './StatusPages'

function toRouterRelativePath(targetPath: string, appBase: string): string {
  const base = normalizeBasePath(appBase)
  if (targetPath === base || targetPath === base.slice(0, -1)) {
    return '/'
  }
  if (targetPath.startsWith(base)) {
    return `/${targetPath.slice(base.length)}`
  }
  return '/'
}

export function AuthCallbackPage({ fallbackPath }: { fallbackPath: string }) {
  const { adapter } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!adapter.completeCallback) {
      void navigate('/', { replace: true })
      return
    }
    let active = true
    adapter
      .completeCallback()
      .then((targetPath) => {
        if (active) {
          // Use client-side navigation so in-memory OIDC tokens survive callback completion.
          void navigate(toRouterRelativePath(targetPath, fallbackPath), {
            replace: true,
          })
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : '认证回调处理失败')
        }
      })
    return () => {
      active = false
    }
  }, [adapter, fallbackPath, navigate])

  if (error) {
    return (
      <ErrorPage
        title="登录回调失败"
        message={error}
        extra={
          <Button type="primary" href={fallbackPath}>
            返回首页
          </Button>
        }
      />
    )
  }

  return <LoadingPage tip="正在完成身份验证…" />
}
