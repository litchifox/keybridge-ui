import type { ReactNode } from 'react'
import { App, ConfigProvider } from 'antd'
import enUS from 'antd/locale/en_US'
import zhCN from 'antd/locale/zh_CN'

export interface ShellThemeConfig {
  colorPrimary?: string
  borderRadius?: number
}

export function ShellProvider({
  locale = 'zh-CN',
  theme,
  children,
}: {
  locale?: 'zh-CN' | 'en-US'
  theme?: ShellThemeConfig
  children: ReactNode
}) {
  return (
    <ConfigProvider
      locale={locale === 'en-US' ? enUS : zhCN}
      theme={{
        token: {
          colorPrimary: theme?.colorPrimary ?? '#1668dc',
          borderRadius: theme?.borderRadius ?? 6,
        },
      }}
    >
      <App>{children}</App>
    </ConfigProvider>
  )
}
