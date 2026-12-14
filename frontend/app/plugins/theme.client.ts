import { useSettingsStore } from '~/stores/settings'

export default defineNuxtPlugin((nuxtApp) => {
  const settings = useSettingsStore()
  nuxtApp.hook('app:mounted', () => {
    settings.syncStoredTheme()
    // Run non-blocking after mount so SSR hydration completes cleanly without mismatch.
    void settings.load().catch(() => {})
  })
})
