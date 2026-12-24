import {
  InMemoryWebStorage,
  UserManager,
  WebStorageStateStore,
  type User,
} from 'oidc-client-ts'
import type { AuthAdapter } from '../adapter'
import type { OidcTokenStorageMode } from '../config'
import {
  createLoopGuard,
  isSafeReturnPath,
  normalizeBasePath,
  type StorageLike,
} from '../security'

export interface OidcManagerLike {
  getUser(): Promise<User | null>
  signinRedirect(args?: { state?: unknown }): Promise<void>
  signinRedirectCallback(): Promise<User>
  signinSilent(): Promise<User | null>
  signoutRedirect(args?: { id_token_hint?: string }): Promise<void>
  removeUser(): Promise<void>
}

export interface OidcAdapterOptions {
  authority: string
  clientId: string
  appBase: string
  scope?: string
  redirectPath?: string
  postLogoutRedirectPath?: string
  tokenStorage?: OidcTokenStorageMode
  silentRenew?: boolean
  origin?: string
  storage?: StorageLike
  now?: () => number
  /** Dependency injection for unit testing */
  userManager?: OidcManagerLike
}

function isReturnState(value: unknown): value is { returnPath: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'returnPath' in value &&
    typeof (value as { returnPath: unknown }).returnPath === 'string'
  )
}

export function createOidcAdapter(options: OidcAdapterOptions): AuthAdapter {
  const appBase = normalizeBasePath(options.appBase)
  const origin = options.origin ?? window.location.origin
  const redirectPath = options.redirectPath ?? `${appBase}auth/callback`
  const postLogoutRedirectPath = options.postLogoutRedirectPath ?? appBase
  const tokenStorage = options.tokenStorage ?? 'memory'
  const silentRenewEnabled = options.silentRenew !== false
  const sessionStore = options.storage ?? window.sessionStorage
  const loopGuard = createLoopGuard({
    key: `keybridge-oidc-attempt:${appBase}`,
    storage: sessionStore,
    now: options.now,
  })

  const manager: OidcManagerLike =
    options.userManager ??
    new UserManager({
      authority: options.authority,
      client_id: options.clientId,
      redirect_uri: `${origin}${redirectPath}`,
      post_logout_redirect_uri: `${origin}${postLogoutRedirectPath}`,
      response_type: 'code',
      scope: options.scope ?? 'openid profile email',
      automaticSilentRenew: silentRenewEnabled,
      // PKCE redirect state needs to survive the top-level redirect round-trip.
      stateStore: new WebStorageStateStore({ store: window.sessionStorage }),
      // Tokens default to pure memory; localStorage is never used.
      userStore: new WebStorageStateStore({
        store:
          tokenStorage === 'session'
            ? window.sessionStorage
            : new InMemoryWebStorage(),
      }),
    })

  let inflightRefresh: Promise<User | null> | null = null
  let inflightCallback: Promise<string> | null = null
  let redirecting = false

  async function trySilentRenew(): Promise<User | null> {
    if (!silentRenewEnabled) return null
    if (!inflightRefresh) {
      inflightRefresh = manager
        .signinSilent()
        .catch(() => null)
        .finally(() => {
          inflightRefresh = null
        })
    }
    return inflightRefresh
  }

  return {
    mode: 'oidc',
    credentialsMode: 'omit',

    async init() {
      const existing = await manager.getUser()
      if (existing && !existing.expired) return
      if (tokenStorage === 'memory' && silentRenewEnabled) {
        await trySilentRenew()
      }
    },

    completeCallback() {
      if (!inflightCallback) {
        inflightCallback = (async () => {
          const user = await manager.signinRedirectCallback()
          loopGuard.clear()
          const state = user.state
          if (
            isReturnState(state) &&
            isSafeReturnPath(state.returnPath, appBase)
          ) {
            return state.returnPath
          }
          return appBase
        })()
      }
      return inflightCallback
    },

    async applyRequestHeaders(headers) {
      let user = await manager.getUser()
      if ((!user || user.expired) && silentRenewEnabled) {
        user = await trySilentRenew()
      }
      if (user && !user.expired && user.access_token) {
        headers.set('Authorization', `Bearer ${user.access_token}`)
      }
    },

    onUserLoaded() {
      loopGuard.clear()
    },

    async handleUnauthorized(returnPath) {
      const refreshed = await trySilentRenew()
      if (refreshed && !refreshed.expired && refreshed.access_token) {
        return 'retried'
      }
      if (redirecting) return 'redirecting'
      const safeReturn = isSafeReturnPath(returnPath, appBase)
        ? returnPath
        : appBase
      loopGuard.recordOrThrow()
      redirecting = true
      inflightCallback = null
      await manager.signinRedirect({ state: { returnPath: safeReturn } })
      return 'redirecting'
    },

    async logout() {
      inflightCallback = null
      const user = await manager.getUser()
      await manager.removeUser()
      loopGuard.clear()
      await manager.signoutRedirect({
        id_token_hint: user?.id_token,
      })
    },

    clearLoopState() {
      loopGuard.clear()
    },
  }
}
