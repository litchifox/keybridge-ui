import type { AuthMode } from './config'

export interface CsrfInfo {
  headerName: string
  token: string
}

export interface MenuItemContract {
  id: string
  title: string
  path?: string | null
  external?: boolean
  permission?: string
  children?: MenuItemContract[] | null
}

export interface CurrentUserContract {
  username: string
  displayName?: string
  menus: MenuItemContract[]
  permissions: string[]
  csrf?: CsrfInfo
}

export interface HttpRequestOptions {
  signal?: AbortSignal
  method?: string
  body?: unknown
  mode?: 'json' | 'blob' | 'empty'
}

export interface HttpClient {
  request<T>(path: string, config?: HttpRequestOptions): Promise<T>
}

export interface AuthAdapter {
  readonly mode: AuthMode
  readonly credentialsMode: RequestCredentials
  init(): Promise<void>
  completeCallback?(): Promise<string>
  applyRequestHeaders(headers: Headers, method: string): Promise<void>
  onUserLoaded?(user: Pick<CurrentUserContract, 'csrf'>): void
  handleUnauthorized(returnPath: string): Promise<'retried' | 'redirecting'>
  logout(http: HttpClient): Promise<void>
  clearLoopState?(): void
}
