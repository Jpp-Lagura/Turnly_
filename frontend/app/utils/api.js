export function apiFetch(resource, options = {}) {
  const path = String(resource).replace(/^\/+/, '')
  const apiBase = (useRuntimeConfig().public.apiBase || '/api').replace(/\/+$/, '')
  const token = getAccessToken()
  const requestOptions = token
    ? {
        ...options,
        headers: {
          ...(options.headers || {}),
          Authorization: `Bearer ${token}`,
        },
      }
    : options

  return $fetch(`${apiBase}/${path}`, requestOptions)
}

function getAccessToken() {
  if (!import.meta.client) return null

  try {
    return (
      localStorage.getItem('turnly_access_token') ||
      sessionStorage.getItem('turnly_access_token')
    )
  } catch {
    return null
  }
}
