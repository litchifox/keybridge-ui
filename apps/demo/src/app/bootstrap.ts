import {
  createCasBffAdapter,
  createHttpClient,
  createMockAdapter,
  createOidcAdapter,
  type AuthAdapter,
  type HttpClient,
  type MockAdapterController,
  type RuntimeAppConfig,
} from '@keybridge/auth-client'
import { createDemoMockFetcher } from './mock-api'
import { DEMO_PERMISSIONS } from './paths'

export interface DemoRuntime {
  config: RuntimeAppConfig
  adapter: AuthAdapter
  http: HttpClient
  mockController?: MockAdapterController
}

export function createDemoRuntime(config: RuntimeAppConfig): DemoRuntime {
  if (config.auth.mode === 'oidc') {
    const oidc = config.auth.oidc
    if (!oidc?.authority || !oidc.clientId) {
      throw new Error('OIDC mode requires auth.oidc.authority and clientId')
    }
    const adapter = createOidcAdapter({
      authority: oidc.authority,
      clientId: oidc.clientId,
      appBase: config.appBase,
      scope: oidc.scope,
      redirectPath: oidc.redirectPath,
      postLogoutRedirectPath: oidc.postLogoutRedirectPath,
      tokenStorage: oidc.tokenStorage,
      silentRenew: oidc.silentRenew,
    })
    return {
      config,
      adapter,
      http: createHttpClient({ adapter }),
    }
  }

  if (config.auth.mode === 'cas-bff') {
    const casBff = config.auth.casBff
    const adapter = createCasBffAdapter({
      appBase: config.appBase,
      loginPath: casBff?.loginPath ?? `${config.apiBase}/auth/login`,
      logoutPath: casBff?.logoutPath ?? `${config.apiBase}/auth/logout`,
      logoutRedirectPattern: casBff?.logoutRedirectPattern
        ? new RegExp(casBff.logoutRedirectPattern)
        : undefined,
    })
    return {
      config,
      adapter,
      http: createHttpClient({ adapter }),
    }
  }

  const mockController = createMockAdapter({
    personas: [
      {
        id: 'admin',
        username: 'alice.admin',
        displayName: 'Alice (管理员)',
        permissions: [
          DEMO_PERMISSIONS.policiesRead,
          DEMO_PERMISSIONS.policiesWrite,
          DEMO_PERMISSIONS.policiesExport,
          DEMO_PERMISSIONS.auditRead,
        ],
      },
      {
        id: 'viewer',
        username: 'bob.viewer',
        displayName: 'Bob (只读用户)',
        permissions: [DEMO_PERMISSIONS.policiesRead],
      },
    ],
  })

  return {
    config,
    adapter: mockController.adapter,
    http: createHttpClient({
      adapter: mockController.adapter,
      fetcher: createDemoMockFetcher(mockController),
    }),
    mockController,
  }
}
