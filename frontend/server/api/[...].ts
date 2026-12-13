import { createError, defineEventHandler, proxyRequest } from 'h3'

export function resolveApiProxyTarget(
  runtimeTarget?: unknown,
  envTarget: string | undefined = process.env.NUXT_API_PROXY_TARGET,
  isDev: boolean = Boolean(import.meta.dev),
): string {
  const raw =
    (typeof runtimeTarget === 'string' && runtimeTarget.trim()) ||
    (typeof envTarget === 'string' && envTarget.trim()) ||
    (isDev ? 'http://127.0.0.1:3003' : '')

  return raw.replace(/\/+$/, '')
}

export function buildUpstreamUrl(targetBase: string, requestPath: string): string {
  const stripped = requestPath.replace(/^\/api(?=\/|\?|$)/, '')
  const normalizedPath = !stripped
    ? '/'
    : stripped.startsWith('/')
      ? stripped
      : `/${stripped}`
  return `${targetBase}${normalizedPath}`
}

export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event)
  const targetBase = resolveApiProxyTarget(config?.apiProxyTarget)

  if (!targetBase) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Service Unavailable',
      message: 'Backend API proxy target (NUXT_API_PROXY_TARGET) is not configured.',
    })
  }

  const upstreamUrl = buildUpstreamUrl(targetBase, event.path || '/')
  return proxyRequest(event, upstreamUrl, {
    streamRequest: true,
  })
})
