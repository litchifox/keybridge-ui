import type { AuthAdapter, HttpClient, HttpRequestOptions } from './adapter'
import { HttpError, isSafeRelativePath, type FieldError } from './security'

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export interface CreateHttpClientOptions {
  adapter: AuthAdapter
  getReturnPath?: () => string
  timeoutMs?: number
  /** Optional custom fetch (useful for mock mode or tests) */
  fetcher?: FetchLike
}

export function createHttpClient(options: CreateHttpClientOptions): HttpClient {
  const getReturnPath =
    options.getReturnPath ??
    (() => window.location.pathname + window.location.search)
  const timeoutMs = options.timeoutMs ?? 15_000

  async function execute<T>(
    path: string,
    config: HttpRequestOptions,
    hasRetried: boolean,
  ): Promise<T> {
    if (!isSafeRelativePath(path)) {
      throw new HttpError('接口地址不正确', 0, 'INVALID_URL')
    }

    const method = (config.method ?? 'GET').toUpperCase()
    const headers = new Headers({
      Accept:
        config.mode === 'blob'
          ? 'application/octet-stream, application/json'
          : 'application/json',
    })

    await options.adapter.applyRequestHeaders(headers, method)

    if (config.body !== undefined) {
      headers.set('Content-Type', 'application/json')
    }

    const timeout = AbortSignal.timeout(timeoutMs)
    const signal = config.signal
      ? AbortSignal.any([timeout, config.signal])
      : timeout

    const fetchFn: FetchLike =
      options.fetcher ?? ((input, init) => fetch(input, init))

    let response: Response
    try {
      response = await fetchFn(path, {
        method,
        headers,
        signal,
        credentials: options.adapter.credentialsMode,
        redirect: 'manual',
        body:
          config.body === undefined ? undefined : JSON.stringify(config.body),
      })
    } catch (error) {
      if (config.signal?.aborted) throw error
      throw new HttpError(
        timeout.aborted ? '请求超时，请重试' : '网络连接失败，请重试',
        0,
        'NETWORK_ERROR',
      )
    }

    if (response.type === 'opaqueredirect' || response.status === 401) {
      if (!hasRetried) {
        const outcome =
          await options.adapter.handleUnauthorized(getReturnPath())
        if (outcome === 'retried') {
          return execute<T>(path, config, true)
        }
      }
      throw new HttpError('正在前往登录', 401, 'UNAUTHENTICATED')
    }

    const contentType = response.headers.get('content-type') ?? ''
    const isJson =
      contentType.includes('application/json') || contentType.includes('+json')

    if (!response.ok) {
      let message =
        response.status === 403
          ? '没有访问权限或安全校验失败'
          : '请求失败，请稍后重试'
      let code = 'REQUEST_FAILED'
      let traceId: string | undefined
      const fieldErrors: FieldError[] = []

      if (isJson) {
        const body: unknown = await response.json().catch(() => null)
        if (body && typeof body === 'object') {
          if ('message' in body && typeof body.message === 'string') {
            message = body.message
          }
          if ('code' in body && typeof body.code === 'string') {
            code = body.code
          }
          if ('traceId' in body && typeof body.traceId === 'string') {
            traceId = body.traceId
          }
          if ('fieldErrors' in body && Array.isArray(body.fieldErrors)) {
            for (const item of body.fieldErrors) {
              if (
                item &&
                typeof item === 'object' &&
                'field' in item &&
                typeof item.field === 'string' &&
                'message' in item &&
                typeof item.message === 'string'
              ) {
                fieldErrors.push({ field: item.field, message: item.message })
              }
            }
          }
        }
      }

      throw new HttpError(message, response.status, code, traceId, fieldErrors)
    }

    if (response.status === 204 || config.mode === 'empty') {
      return undefined as T
    }

    if (config.mode === 'blob') {
      if (isJson || contentType.includes('text/html') || !contentType) {
        throw new HttpError(
          '下载响应格式不正确',
          response.status,
          'INVALID_DOWNLOAD',
        )
      }
      return (await response.blob()) as T
    }

    if (!isJson) {
      if (contentType.includes('text/html')) {
        await options.adapter.handleUnauthorized(getReturnPath())
        throw new HttpError('正在前往登录', 401, 'UNAUTHENTICATED')
      }
      throw new HttpError(
        '服务响应格式不正确',
        response.status,
        'INVALID_RESPONSE',
      )
    }

    return (await response.json()) as T
  }

  return {
    request: <T>(path: string, config: HttpRequestOptions = {}) =>
      execute<T>(path, config, false),
  }
}
