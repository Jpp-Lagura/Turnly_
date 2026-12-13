
export default defineNuxtRouteMiddleware((to) => {
  const auth = useAuthStore()

  if (import.meta.server) return

  auth.initialize()

  if (!auth.user) {
    return navigateTo('/auth')
  }

  const requiredRole = to.meta.role

  if (requiredRole && auth.user.role !== requiredRole) {
    return navigateTo(auth.homeFor(auth.user.role))
  }
})
