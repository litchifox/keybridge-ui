import { execFileSync } from 'node:child_process'
import react from '@vitejs/plugin-react'
import { defineConfig, type ProxyOptions, type UserConfig } from 'vite'

export interface AppViteOptions {
  /** URL base path, e.g. '/demo/' */
  base: string
  /** Optional dev server proxy rules */
  proxy?: Record<string, string | ProxyOptions>
  /** Optional dev server port */
  port?: number
}

function getGitRevision(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim()
  } catch {
    return 'local'
  }
}

export function createAppViteConfig(options: AppViteOptions): UserConfig {
  return defineConfig({
    base: options.base,
    plugins: [react()],
    define: {
      __BUILD_VERSION__: JSON.stringify(
        `${getGitRevision()} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}Z`,
      ),
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined
            if (id.includes('antd') || id.includes('@ant-design')) {
              return 'antd-vendor'
            }
            if (id.includes('oidc-client-ts')) {
              return 'oidc-vendor'
            }
            if (id.includes('@tanstack/react-query')) {
              return 'query-vendor'
            }
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('react-router')
            ) {
              return 'react-vendor'
            }
            return undefined
          },
        },
      },
    },
    server: {
      port: options.port,
      proxy: options.proxy,
    },
  })
}
