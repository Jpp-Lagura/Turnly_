
export default defineNuxtRouteMiddleware(() => {
  const auth = useAuthStore()

  if (import.meta.server) return

  auth.initialize()

  if (auth.user) {
    return navigateTo(auth.homeFor(auth.user.role))
  }
})
