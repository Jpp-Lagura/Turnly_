import { useSettingsStore } from '~/stores/settings'

export default defineNuxtPlugin(() => {
  const settings = useSettingsStore()
  // Run non-blocking on boot so SSR hydration completes immediately without plugin errors.
  void settings.load().catch(() => {})
})
