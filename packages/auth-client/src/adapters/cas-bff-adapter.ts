import type { AuthAdapter, CsrfInfo, HttpClient } from '../adapter'
import {
  createLoopGuard,
  HttpError,
  isSafeRelativePath,
  isSafeReturnPath,
  normalizeBasePath,
  type StorageLike,
} from '../security'

export interface CasBffAdapterOptions {
  appBase: string
  loginPath: string
  logoutPath: string
  logoutRedirectPattern?: RegExp
  navigate?: (url: string) => void
  storage?: StorageLike
  now?: () => number
}

export function createCasBffAdapter(
  options: CasBffAdapterOptions,
): AuthAdapter {
  const appBase = normalizeBasePath(options.appBase)
  const navigate =
    options.navigate ?? ((url: string) => window.location.assign(url))
  const storage = options.storage ?? window.sessionStorage
  const loopGuard = createLoopGuard({
    key: `keybridge-login-attempt:${appBase}`,
    storage,
    now: options.now,
  })
  const logoutRedirectPattern =
    options.logoutRedirectPattern ?? /^\/(?:[a-zA-Z0-9_-]+\/)?logout$/

  let csrf: CsrfInfo | undefined
  let navigating = false

  return {
    mode: 'cas-bff',
    credentialsMode: 'same-origin',

    async init() {
      // Session is validated lazily when the app queries /me.
    },

    async applyRequestHeaders(headers, method) {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        if (!csrf) {
          throw new HttpError(
            '安全校验信息已失效，请刷新页面重试。',
            403,
            'CSRF_MISSING',
          )
        }
        headers.set(csrf.headerName, csrf.token)
      }
    },

    onUserLoaded(user) {
      if (user.csrf) {
        csrf = user.csrf
      }
      loopGuard.clear()
    },

    async handleUnauthorized(returnPath) {
      csrf = undefined
      if (navigating) return 'redirecting'
      if (
        !isSafeReturnPath(returnPath, appBase) ||
        !isSafeRelativePath(options.loginPath)
      ) {
        throw new HttpError('登录回跳地址不正确', 0, 'INVALID_REDIRECT')
      }
      loopGuard.recordOrThrow()
      navigating = true
      navigate(
        `${options.loginPath}?${new URLSearchParams({ redirect: returnPath })}`,
      )
      return 'redirecting'
    },

    async logout(http: HttpClient) {
      const target = await http.request<{ redirect: string }>(
        options.logoutPath,
        { method: 'POST' },
      )
      if (
        !isSafeRelativePath(target.redirect) ||
        !logoutRedirectPattern.test(target.redirect)
      ) {
        throw new HttpError('退出跳转地址不正确', 0, 'INVALID_LOGOUT_REDIRECT')
      }
      csrf = undefined
      navigate(target.redirect)
    },

    clearLoopState() {
      loopGuard.clear()
    },
  }
}
