import { useEffect, useState } from 'react'
import { useAuth } from '@keybridge/auth-client'
import { Button } from 'antd'
import { ErrorPage, LoadingPage } from './StatusPages'

export function AuthCallbackPage({ fallbackPath }: { fallbackPath: string }) {
  const { adapter } = useAuth()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!adapter.completeCallback) {
      window.location.replace(fallbackPath)
      return
    }
    let active = true
    adapter
      .completeCallback()
      .then((targetPath) => {
        if (active) {
          window.location.replace(targetPath)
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
  }, [adapter, fallbackPath])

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
