import { describe, expect, it } from 'vitest'
import { buildUpstreamUrl, resolveApiProxyTarget } from '~~/server/api/[...].ts'

describe('Nitro runtime API proxy helpers', () => {
  it('prefers runtimeConfig target, falls back to env, and only defaults to localhost in dev', () => {
    expect(resolveApiProxyTarget('https://turnly-api.onrender.com///', '', false)).toBe(
      'https://turnly-api.onrender.com'
    )
    expect(resolveApiProxyTarget('', 'https://env-api.turnly.test/', false)).toBe(
      'https://env-api.turnly.test'
    )
    expect(resolveApiProxyTarget('', '', false)).toBe('')
    expect(resolveApiProxyTarget('', '', true)).toBe('http://127.0.0.1:3003')
  })

  it('strips the /api prefix while preserving nested paths and query strings', () => {
    expect(buildUpstreamUrl('https://turnly-api.onrender.com', '/api/health')).toBe(
      'https://turnly-api.onrender.com/health'
    )
    expect(
      buildUpstreamUrl('https://turnly-api.onrender.com', '/api/users?role=student&_limit=10')
    ).toBe('https://turnly-api.onrender.com/users?role=student&_limit=10')
    expect(buildUpstreamUrl('https://turnly-api.onrender.com', '/api?ping=1')).toBe(
      'https://turnly-api.onrender.com/?ping=1'
    )
  })
})
