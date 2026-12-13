import { defineEventHandler, setResponseHeader } from 'h3'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store, no-cache, must-revalidate')
  return {
    ok: true,
    status: 'ok',
    service: 'turnly-web',
  }
})
