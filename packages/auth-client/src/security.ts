export interface FieldError {
  field: string
  message: string
}

export class HttpError extends Error {
  readonly status: number
  readonly code: string
  readonly traceId?: string
  readonly fieldErrors: FieldError[]

  constructor(
    message: string,
    status: number,
    code: string,
    traceId?: string,
    fieldErrors: FieldError[] = [],
  ) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.code = code
    this.traceId = traceId
    this.fieldErrors = fieldErrors
  }
}

function hasControlCharacters(value: string): boolean {
  return [...value].some((char) => {
    const code = char.codePointAt(0) ?? 0
    return code < 32 || code === 127
  })
}

export function isSafeRelativePath(path: string): boolean {
  if (
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.includes('\\') ||
    hasControlCharacters(path)
  ) {
    return false
  }
  try {
    const rawPathname = path.split(/[?#]/u)[0] ?? ''
    if (/(?:%2f|%5c)/iu.test(rawPathname)) return false
    const decodedPath = decodeURIComponent(rawPathname)
    return (
      !decodedPath.startsWith('//') &&
      !decodedPath.includes('\\') &&
      !decodedPath.includes('%') &&
      !hasControlCharacters(decodedPath)
    )
  } catch {
    return false
  }
}

export function normalizeBasePath(base: string): string {
  const trimmed = base.trim()
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

export function isSafeReturnPath(returnPath: string, appBase: string): boolean {
  const base = normalizeBasePath(appBase)
  if (!isSafeRelativePath(returnPath)) return false
  if (!returnPath.startsWith(base)) return false
  try {
    const normalized = new URL(returnPath, 'https://local.invalid').pathname
    return normalized.startsWith(base)
  } catch {
    return false
  }
}

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export function createLoopGuard(options: {
  key: string
  storage: StorageLike
  windowMs?: number
  now?: () => number
}) {
  const windowMs = options.windowMs ?? 60_000
  const now = options.now ?? (() => Date.now())

  return {
    recordOrThrow(): void {
      const timestamp = now()
      try {
        const previous = Number(options.storage.getItem(options.key))
        if (previous > 0 && timestamp - previous < windowMs) {
          throw new HttpError(
            '登录未能恢复会话，请检查 Cookie 或认证配置后稍候重试。',
            401,
            'LOGIN_LOOP',
          )
        }
        options.storage.setItem(options.key, String(timestamp))
      } catch (error) {
        if (error instanceof HttpError) throw error
        throw new HttpError(
          '浏览器无法写入会话存储，请检查隐私设置后重试。',
          0,
          'STORAGE_UNAVAILABLE',
        )
      }
    },
    clear(): void {
      try {
        options.storage.removeItem(options.key)
      } catch {
        // Session recovery still succeeds when storage is blocked.
      }
    },
  }
}
