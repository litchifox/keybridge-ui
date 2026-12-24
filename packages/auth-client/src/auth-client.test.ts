import type { User } from 'oidc-client-ts'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createCasBffAdapter,
  createHttpClient,
  createMockAdapter,
  createOidcAdapter,
  isSafeRelativePath,
  isSafeReturnPath,
  validateRuntimeConfig,
  type OidcManagerLike,
  type StorageLike,
} from './index'

afterEach(() => vi.unstubAllGlobals())

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value)
    },
    removeItem: (key) => {
      map.delete(key)
    },
  }
}

function fakeOidcUser(overrides: Partial<User> = {}): User {
  return {
    access_token: 'jwt-token-v1',
    id_token: 'id-token-v1',
    token_type: 'Bearer',
    expired: false,
    profile: {
      sub: 'u-1',
      iss: 'https://idp.test',
      aud: 'demo',
      exp: 0,
      iat: 0,
    },
    state: undefined,
    expires_in: 300,
    scopes: ['openid'],
    toStorageString: () => '',
    ...overrides,
  } as User
}

describe('security path validation', () => {
  it.each([
    '//evil.test',
    'https://evil.test',
    'javascript:alert(1)',
    '/\\evil',
    '/%2f%2fevil',
    '/%255cevil',
    '/\n',
  ])('rejects unsafe path %s', (path) => {
    expect(isSafeRelativePath(path)).toBe(false)
  })

  it('validates return paths scoped under appBase', () => {
    expect(isSafeReturnPath('/demo/items?page=2', '/demo/')).toBe(true)
    expect(isSafeReturnPath('/demo/../../evil', '/demo/')).toBe(false)
    expect(isSafeReturnPath('/other/items', '/demo/')).toBe(false)
  })
})

describe('cas-bff adapter + http client', () => {
  it('redirects on 401 with same-origin credentials, deduplicates, and prevents loops', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('', { status: 401 }))
    const navigate = vi.fn()
    const storage = createMemoryStorage()
    const adapter = createCasBffAdapter({
      appBase: '/demo/',
      loginPath: '/api/demo/auth/login',
      logoutPath: '/api/demo/auth/logout',
      navigate,
      storage,
      now: () => 100_000,
    })
    const http = createHttpClient({
      adapter,
      getReturnPath: () => '/demo/items?page=2',
      fetcher: fetchMock,
    })

    await expect(http.request('/api/demo/me')).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
    })
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      credentials: 'same-origin',
      redirect: 'manual',
    })
    expect(navigate).toHaveBeenCalledOnce()
    expect(navigate).toHaveBeenCalledWith(
      '/api/demo/auth/login?redirect=%2Fdemo%2Fitems%3Fpage%3D2',
    )

    // A fresh adapter instance within 60s hits the loop guard.
    const secondAdapter = createCasBffAdapter({
      appBase: '/demo/',
      loginPath: '/api/demo/auth/login',
      logoutPath: '/api/demo/auth/logout',
      navigate: vi.fn(),
      storage,
      now: () => 120_000,
    })
    await expect(
      secondAdapter.handleUnauthorized('/demo/'),
    ).rejects.toMatchObject({
      code: 'LOGIN_LOOP',
    })
  })

  it('requires CSRF on writes, accepts 204, and does not redirect on 403/502 HTML', async () => {
    const navigate = vi.fn()
    const adapter = createCasBffAdapter({
      appBase: '/demo/',
      loginPath: '/api/demo/auth/login',
      logoutPath: '/api/demo/auth/logout',
      navigate,
      storage: createMemoryStorage(),
    })

    const writeFetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }))
    const http = createHttpClient({
      adapter,
      getReturnPath: () => '/demo/',
      fetcher: writeFetch,
    })

    await expect(
      http.request('/api/demo/items', { method: 'POST', body: { name: 'a' } }),
    ).rejects.toMatchObject({ code: 'CSRF_MISSING' })
    expect(writeFetch).not.toHaveBeenCalled()

    adapter.onUserLoaded?.({
      csrf: { headerName: 'X-CSRF-TOKEN', token: 'csrf-123' },
    })
    await expect(
      http.request('/api/demo/items', { method: 'POST', body: { name: 'a' } }),
    ).resolves.toBeUndefined()
    const sentHeaders = writeFetch.mock.calls[0]?.[1]?.headers as Headers
    expect(sentHeaders.get('X-CSRF-TOKEN')).toBe('csrf-123')

    for (const status of [403, 502]) {
      const errorHttp = createHttpClient({
        adapter,
        getReturnPath: () => '/demo/',
        fetcher: vi.fn().mockResolvedValue(
          new Response('<html>gateway error</html>', {
            status,
            headers: { 'Content-Type': 'text/html' },
          }),
        ),
      })
      await expect(errorHttp.request('/api/demo/me')).rejects.toMatchObject({
        status,
      })
    }
    expect(navigate).not.toHaveBeenCalled()
  })

  it('treats 200 HTML as unauthenticated and refuses JSON error as blob download', async () => {
    const navigate = vi.fn()
    const adapter = createCasBffAdapter({
      appBase: '/demo/',
      loginPath: '/api/demo/auth/login',
      logoutPath: '/api/demo/auth/logout',
      navigate,
      storage: createMemoryStorage(),
    })

    const loginHtmlHttp = createHttpClient({
      adapter,
      getReturnPath: () => '/demo/',
      fetcher: vi.fn().mockResolvedValue(
        new Response('<html>CAS Login</html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        }),
      ),
    })
    await expect(loginHtmlHttp.request('/api/demo/me')).rejects.toMatchObject({
      status: 401,
    })
    expect(navigate).toHaveBeenCalledOnce()

    const blobHttp = createHttpClient({
      adapter,
      getReturnPath: () => '/demo/',
      fetcher: vi.fn().mockResolvedValue(
        new Response('{"code":"ERR"}', {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    })
    await expect(
      blobHttp.request('/api/demo/export', { mode: 'blob' }),
    ).rejects.toMatchObject({ code: 'INVALID_DOWNLOAD' })
  })
})

describe('oidc adapter (PKCE + JWT)', () => {
  it('injects Bearer JWT, performs single-flight silent renew on 401, and retries once', async () => {
    let activeUser: User | null = fakeOidcUser({ access_token: 'expired-jwt' })
    const signinSilent = vi.fn().mockImplementation(async () => {
      activeUser = fakeOidcUser({ access_token: 'fresh-jwt' })
      return activeUser
    })
    const manager: OidcManagerLike = {
      getUser: vi.fn().mockImplementation(async () => activeUser),
      signinRedirect: vi.fn(),
      signinRedirectCallback: vi.fn(),
      signinSilent,
      signoutRedirect: vi.fn(),
      removeUser: vi.fn(),
    }

    const adapter = createOidcAdapter({
      authority: 'https://idp.example.com/realms/demo',
      clientId: 'demo-web',
      appBase: '/demo/',
      origin: 'https://app.example.com',
      storage: createMemoryStorage(),
      userManager: manager,
    })

    const fetcher = vi.fn().mockImplementation(async (_url, init) => {
      const auth = (init?.headers as Headers).get('Authorization')
      if (auth === 'Bearer fresh-jwt') {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response('', { status: 401 })
    })

    const http = createHttpClient({
      adapter,
      getReturnPath: () => '/demo/items',
      fetcher,
    })

    const [r1, r2] = await Promise.all([
      http.request<{ ok: boolean }>('/api/demo/items'),
      http.request<{ ok: boolean }>('/api/demo/me'),
    ])
    expect(r1.ok).toBe(true)
    expect(r2.ok).toBe(true)
    // Concurrent 401s share a single silent renew call.
    expect(signinSilent).toHaveBeenCalledOnce()
    expect(manager.signinRedirect).not.toHaveBeenCalled()
  })

  it('redirects to IdP when silent renew fails and validates callback return path', async () => {
    const manager: OidcManagerLike = {
      getUser: vi.fn().mockResolvedValue(null),
      signinRedirect: vi.fn().mockResolvedValue(undefined),
      signinRedirectCallback: vi
        .fn()
        .mockResolvedValueOnce(
          fakeOidcUser({ state: { returnPath: '/demo/items?page=3' } }),
        )
        .mockResolvedValueOnce(
          fakeOidcUser({ state: { returnPath: 'https://evil.test/phish' } }),
        ),
      signinSilent: vi.fn().mockRejectedValue(new Error('login_required')),
      signoutRedirect: vi.fn(),
      removeUser: vi.fn(),
    }

    const adapter = createOidcAdapter({
      authority: 'https://idp.example.com/realms/demo',
      clientId: 'demo-web',
      appBase: '/demo/',
      origin: 'https://app.example.com',
      storage: createMemoryStorage(),
      userManager: manager,
    })

    const outcome = await adapter.handleUnauthorized('/demo/items')
    expect(outcome).toBe('redirecting')
    expect(manager.signinRedirect).toHaveBeenCalledWith({
      state: { returnPath: '/demo/items' },
    })

    // React StrictMode double-invoke must only consume the authorization code once.
    const [cb1, cb2] = await Promise.all([
      adapter.completeCallback?.(),
      adapter.completeCallback?.(),
    ])
    expect(cb1).toBe('/demo/items?page=3')
    expect(cb2).toBe('/demo/items?page=3')
    expect(manager.signinRedirectCallback).toHaveBeenCalledOnce()

    const unsafeAdapter = createOidcAdapter({
      authority: 'https://idp.example.com/realms/demo',
      clientId: 'demo-web',
      appBase: '/demo/',
      origin: 'https://app.example.com',
      storage: createMemoryStorage(),
      userManager: manager,
    })
    expect(await unsafeAdapter.completeCallback?.()).toBe('/demo/')
  })
})

describe('mock adapter & runtime config validation', () => {
  it('switches personas and supports logout/signIn', async () => {
    const controller = createMockAdapter({
      personas: [
        {
          id: 'admin',
          username: 'alice',
          displayName: 'Alice',
          permissions: ['items:read', 'items:write'],
        },
        {
          id: 'viewer',
          username: 'bob',
          displayName: 'Bob',
          permissions: ['items:read'],
        },
      ],
    })
    expect(controller.getPersona().id).toBe('admin')
    controller.setPersona('viewer')
    expect(controller.getPersona().username).toBe('bob')
    const headers = new Headers()
    await controller.adapter.applyRequestHeaders(headers, 'GET')
    expect(headers.get('Authorization')).toBe('Bearer mock-jwt.viewer')
  })

  it('validates runtime config and rejects unsafe apiBase', () => {
    const config = validateRuntimeConfig({
      appTitle: 'Demo',
      appBase: '/demo',
      apiBase: '/api/demo',
      locale: 'zh-CN',
      auth: {
        mode: 'oidc',
        oidc: { authority: 'https://idp.test', clientId: 'web' },
      },
    })
    expect(config.appBase).toBe('/demo/')
    expect(config.auth.oidc?.tokenStorage).toBe('memory')

    expect(() =>
      validateRuntimeConfig({
        appTitle: 'Bad',
        appBase: '/demo/',
        apiBase: 'https://evil.test/api',
        auth: { mode: 'mock' },
      }),
    ).toThrow(/unsafe apiBase/)
  })
})
