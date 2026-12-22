import { isSafeRelativePath, normalizeBasePath } from './security'

export type AuthMode = 'oidc' | 'cas-bff' | 'mock'
export type OidcTokenStorageMode = 'memory' | 'session'

export interface OidcRuntimeConfig {
  authority: string
  clientId: string
  scope?: string
  redirectPath?: string
  postLogoutRedirectPath?: string
  tokenStorage?: OidcTokenStorageMode
  silentRenew?: boolean
}

export interface CasBffRuntimeConfig {
  loginPath: string
  logoutPath: string
  logoutRedirectPattern?: string
}

export interface AppSwitcherItem {
  id: string
  title: string
  href: string
  external?: boolean
}

export interface RuntimeAppConfig {
  appTitle: string
  appBase: string
  apiBase: string
  locale: 'zh-CN' | 'en-US'
  layout?: 'side' | 'top'
  auth: {
    mode: AuthMode
    oidc?: OidcRuntimeConfig
    casBff?: CasBffRuntimeConfig
  }
  appSwitcher?: AppSwitcherItem[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function validateRuntimeConfig(raw: unknown): RuntimeAppConfig {
  if (!isRecord(raw)) {
    throw new Error('Invalid runtime config: expected JSON object')
  }
  const appTitle = typeof raw.appTitle === 'string' ? raw.appTitle : 'Keybridge'
  const appBase = normalizeBasePath(
    typeof raw.appBase === 'string' ? raw.appBase : '/',
  )
  const apiBase = typeof raw.apiBase === 'string' ? raw.apiBase : '/api'
  if (!isSafeRelativePath(apiBase)) {
    throw new Error(`Invalid runtime config: unsafe apiBase "${apiBase}"`)
  }
  const locale = raw.locale === 'en-US' ? 'en-US' : 'zh-CN'
  const layout = raw.layout === 'top' ? 'top' : 'side'

  if (!isRecord(raw.auth)) {
    throw new Error('Invalid runtime config: missing "auth" section')
  }
  const mode = raw.auth.mode
  if (mode !== 'oidc' && mode !== 'cas-bff' && mode !== 'mock') {
    throw new Error(
      `Invalid runtime config: unsupported auth.mode "${String(mode)}"`,
    )
  }

  let oidc: OidcRuntimeConfig | undefined
  if (isRecord(raw.auth.oidc)) {
    const tokenStorage =
      raw.auth.oidc.tokenStorage === 'session' ? 'session' : 'memory'
    oidc = {
      authority: String(raw.auth.oidc.authority ?? ''),
      clientId: String(raw.auth.oidc.clientId ?? ''),
      scope:
        typeof raw.auth.oidc.scope === 'string'
          ? raw.auth.oidc.scope
          : 'openid profile email',
      redirectPath:
        typeof raw.auth.oidc.redirectPath === 'string'
          ? raw.auth.oidc.redirectPath
          : `${appBase}auth/callback`,
      postLogoutRedirectPath:
        typeof raw.auth.oidc.postLogoutRedirectPath === 'string'
          ? raw.auth.oidc.postLogoutRedirectPath
          : appBase,
      tokenStorage,
      silentRenew: raw.auth.oidc.silentRenew !== false,
    }
  }

  let casBff: CasBffRuntimeConfig | undefined
  if (isRecord(raw.auth.casBff)) {
    casBff = {
      loginPath: String(raw.auth.casBff.loginPath ?? `${apiBase}/auth/login`),
      logoutPath: String(
        raw.auth.casBff.logoutPath ?? `${apiBase}/auth/logout`,
      ),
      logoutRedirectPattern:
        typeof raw.auth.casBff.logoutRedirectPattern === 'string'
          ? raw.auth.casBff.logoutRedirectPattern
          : undefined,
    }
  }

  const appSwitcher: AppSwitcherItem[] = []
  if (Array.isArray(raw.appSwitcher)) {
    for (const item of raw.appSwitcher) {
      if (
        isRecord(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.href === 'string' &&
        (isSafeRelativePath(item.href) || /^https?:\/\//u.test(item.href))
      ) {
        appSwitcher.push({
          id: item.id,
          title: item.title,
          href: item.href,
          external: Boolean(item.external),
        })
      }
    }
  }

  return {
    appTitle,
    appBase,
    apiBase,
    locale,
    layout,
    auth: { mode, oidc, casBff },
    appSwitcher,
  }
}

export async function loadRuntimeConfig(
  configUrl: string,
): Promise<RuntimeAppConfig> {
  const response = await fetch(configUrl, {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error(`Failed to load runtime config (${response.status})`)
  }
  const json: unknown = await response.json()
  return validateRuntimeConfig(json)
}
