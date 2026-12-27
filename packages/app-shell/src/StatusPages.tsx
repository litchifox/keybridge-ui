import type { ReactNode } from 'react'
import { Button, Card, Result, Space, Spin, Typography } from 'antd'
import styles from './AppShell.module.css'

export function LoadingPage({ tip = '正在加载…' }: { tip?: string }) {
  return (
    <div className={styles.status}>
      <Spin size="large" />
      <p role="status">{tip}</p>
    </div>
  )
}

export function ErrorPage({
  status,
  title,
  message,
  onRetry,
  extra,
}: {
  status?: 403 | 404 | 500
  title?: string
  message: string
  onRetry?: () => void
  extra?: ReactNode
}) {
  const defaultTitle =
    status === 403
      ? '没有访问权限'
      : status === 404
        ? '页面不存在'
        : '请求未完成'

  return (
    <Result
      status={status ?? 'error'}
      title={title ?? defaultTitle}
      subTitle={message}
      extra={
        <Space>
          {onRetry && <Button onClick={onRetry}>重试</Button>}
          {extra}
        </Space>
      }
    />
  )
}

export function PageContainer({
  title,
  subtitle,
  extra,
  children,
}: {
  title: string
  subtitle?: string
  extra?: ReactNode
  children: ReactNode
}) {
  return (
    <section>
      <div className={styles.pageHeader}>
        <div className={styles.pageHeading}>
          <Typography.Title level={5} className={styles.pageTitle}>
            {title}
          </Typography.Title>
          {subtitle && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {subtitle}
            </Typography.Text>
          )}
        </div>
        {extra && (
          <Space size="small" wrap>
            {extra}
          </Space>
        )}
      </div>
      <Card size="small">{children}</Card>
    </section>
  )
}
