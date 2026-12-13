/**
 * Global Vitest setup that recreates the Nuxt runtime surface the app relies on.
 *
 * Vue reactivity/lifecycle APIs, Pinia's `defineStore`, and Nuxt framework
 * primitives (`useRuntimeConfig`, `$fetch`, `navigateTo`, `useRoute`, `useRouter`)
 * are exposed on `globalThis`. Project stores/composables are auto-imported at
 * transform time by `vitest.config.mjs` so `vi.mock(...)` can intercept any module.
 */
import * as vue from 'vue'
import { createPinia, defineStore, setActivePinia, storeToRefs } from 'pinia'
import { config } from '@vue/test-utils'
import { afterEach, beforeEach, vi } from 'vitest'

const VUE_AUTO_IMPORTS = [
  'ref', 'reactive', 'computed', 'watch', 'watchEffect', 'nextTick',
  'onMounted', 'onBeforeMount', 'onBeforeUnmount', 'onUnmounted',
  'shallowRef', 'toRef', 'toRefs', 'unref', 'readonly', 'markRaw', 'h',
]
for (const name of VUE_AUTO_IMPORTS) {
  globalThis[name] = vue[name]
}
globalThis.defineStore = defineStore
globalThis.storeToRefs = storeToRefs

/* ---------- Nuxt composables / helpers ---------- */
export const routeState = vue.reactive({ path: '/', query: {}, params: {}, meta: {} })

globalThis.useRuntimeConfig = () => ({ public: { apiBase: '/api' } })
globalThis.navigateTo = vi.fn()
globalThis.useRoute = () => routeState
globalThis.useRouter = () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() })
globalThis.defineNuxtRouteMiddleware = (fn) => fn

function unmockedFetch(url) {
  return Promise.reject(new Error(`Unmocked network request in test: ${url}`))
}
globalThis.$fetch = vi.fn(unmockedFetch)

/* ---------- Vue Test Utils global stubs ---------- */
const NuxtLinkStub = vue.defineComponent({
  name: 'NuxtLink',
  props: { to: { type: [String, Object], default: '' } },
  setup(props, { slots }) {
    return () => vue.h(
      'a',
      { href: typeof props.to === 'string' ? props.to : '#', 'data-nuxt-link': '' },
      slots.default?.()
    )
  },
})

config.global.stubs = {
  ...config.global.stubs,
  NuxtLink: NuxtLinkStub,
  Icon: true,
}

/* ---------- Per-test isolation ---------- */
beforeEach(() => {
  setActivePinia(createPinia())
  globalThis.$fetch = vi.fn(unmockedFetch)
  globalThis.navigateTo = vi.fn()
  Object.assign(routeState, { path: '/', query: {}, params: {}, meta: {} })
  if (typeof localStorage !== 'undefined') localStorage.clear()
  if (typeof sessionStorage !== 'undefined') sessionStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})
