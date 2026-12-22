import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { AuthAdapter, CurrentUserContract, HttpClient } from '../adapter'

interface AuthContextValue {
  adapter: AuthAdapter
  http: HttpClient
  mePath: string
  ready: boolean
  initError: Error | null
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({
  adapter,
  http,
  mePath,
  skipInit = false,
  children,
}: {
  adapter: AuthAdapter
  http: HttpClient
  mePath: string
  skipInit?: boolean
  children: ReactNode
}) {
  const queryClient = useQueryClient()
  const [ready, setReady] = useState(skipInit)
  const [initError, setInitError] = useState<Error | null>(null)

  useEffect(() => {
    if (skipInit) {
      setReady(true)
      return
    }
    let active = true
    adapter
      .init()
      .then(() => {
        if (active) setReady(true)
      })
      .catch((error: unknown) => {
        if (active) {
          setInitError(
            error instanceof Error ? error : new Error('认证初始化失败'),
          )
          setReady(true)
        }
      })
    return () => {
      active = false
    }
  }, [adapter, skipInit])

  async function logout() {
    await adapter.logout(http)
    queryClient.clear()
  }

  return (
    <AuthContext.Provider
      value={{ adapter, http, mePath, ready, initError, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return ctx
}

export function useCurrentUser<
  T extends CurrentUserContract = CurrentUserContract,
>() {
  const { adapter, http, mePath, ready } = useAuth()
  return useQuery({
    queryKey: ['keybridge-session', adapter.mode, mePath],
    enabled: ready,
    queryFn: async ({ signal }) => {
      const user = await http.request<T>(mePath, { signal })
      adapter.onUserLoaded?.(user)
      return user
    },
    retry: false,
    staleTime: 30_000,
  })
}

export function usePermission(code: string): boolean {
  const { data } = useCurrentUser()
  return data?.permissions.includes(code) ?? false
}

export function Permission({
  code,
  fallback = null,
  children,
}: {
  code: string
  fallback?: ReactNode
  children: ReactNode
}) {
  const allowed = usePermission(code)
  return <>{allowed ? children : fallback}</>
}
